// Real-time sync of a Yjs document over a private Supabase Realtime broadcast channel,
// with the document state persisted in the writing_docs table.
import * as Y from "yjs";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase, toB64, fromB64 } from "./supabase";

export interface Peer { key: string; name: string; role: string; color: string }

export class SupabaseYProvider {
  doc: Y.Doc;
  docId: string;
  channel: RealtimeChannel;
  synced = false;
  readOnly: boolean;
  private pending: Uint8Array[] = [];
  private flushTimer: number | null = null;
  private saveTimer: number | null = null;
  private dirty = false;
  private destroyed = false;
  onPeers: (p: Peer[]) => void = () => {};
  onSaved: (at: Date) => void = () => {};
  onStatus: (s: "connecting" | "live" | "offline") => void = () => {};
  getHtml: () => { html: string; words: number } = () => ({ html: "", words: 0 });

  constructor(doc: Y.Doc, docId: string, me: Omit<Peer, "key">, readOnly: boolean) {
    this.doc = doc;
    this.docId = docId;
    this.readOnly = readOnly;
    this.channel = supabase.channel(`doc:${docId}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: crypto.randomUUID() } },
    });

    this.channel
      .on("broadcast", { event: "u" }, ({ payload }) => {
        Y.applyUpdate(this.doc, fromB64(payload.u), this);
      })
      .on("broadcast", { event: "sync-req" }, ({ payload }) => {
        // another client joined: send what it is missing
        const diff = Y.encodeStateAsUpdate(this.doc, fromB64(payload.sv));
        if (diff.length > 2) this.channel.send({ type: "broadcast", event: "u", payload: { u: toB64(diff) } });
      })
      .on("presence", { event: "sync" }, () => {
        const state = this.channel.presenceState<Omit<Peer, "key">>();
        const peers: Peer[] = [];
        for (const [key, metas] of Object.entries(state)) if (metas[0]) peers.push({ key, ...metas[0] } as Peer);
        this.onPeers(peers);
      });

    this.doc.on("update", this.handleLocalUpdate);
    this.start(me);
  }

  private async start(me: Omit<Peer, "key">) {
    this.onStatus("connecting");
    // 1. load persisted state
    const { data } = await supabase.from("writing_docs").select("ydoc").eq("id", this.docId).single();
    if (this.destroyed) return;
    if (data?.ydoc) Y.applyUpdate(this.doc, fromB64(data.ydoc), "db");
    this.synced = true;
    // 2. join live channel and ask peers for anything newer
    await supabase.realtime.setAuth();
    this.channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        this.onStatus("live");
        await this.channel.track(me);
        this.channel.send({ type: "broadcast", event: "sync-req", payload: { sv: toB64(Y.encodeStateVector(this.doc)) } });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        if (!this.destroyed) this.onStatus("offline");
      }
    });
  }

  private handleLocalUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin === this || origin === "db") return;
    this.pending.push(update);
    if (this.flushTimer == null) this.flushTimer = window.setTimeout(this.flush, 60);
    if (!this.readOnly) {
      this.dirty = true;
      if (this.saveTimer) window.clearTimeout(this.saveTimer);
      this.saveTimer = window.setTimeout(() => this.save(), 1200);
    }
  };

  private flush = () => {
    this.flushTimer = null;
    if (!this.pending.length) return;
    const merged = Y.mergeUpdates(this.pending);
    this.pending = [];
    this.channel.send({ type: "broadcast", event: "u", payload: { u: toB64(merged) } });
  };

  async save(extra: Record<string, unknown> = {}) {
    if (this.readOnly || !this.synced) return;
    this.dirty = false;
    const { html, words } = this.getHtml();
    const { error } = await supabase.from("writing_docs").update({
      ydoc: toB64(Y.encodeStateAsUpdate(this.doc)), content_html: html, word_count: words, ...extra,
    }).eq("id", this.docId);
    if (!error) this.onSaved(new Date());
    return error;
  }

  async destroy() {
    this.destroyed = true;
    this.doc.off("update", this.handleLocalUpdate);
    if (this.flushTimer) { window.clearTimeout(this.flushTimer); this.flush(); }
    if (this.saveTimer) window.clearTimeout(this.saveTimer);
    if (this.dirty) await this.save();
    await supabase.removeChannel(this.channel);
  }
}
