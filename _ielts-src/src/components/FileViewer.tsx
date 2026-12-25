import { useEffect, useRef, useState } from "react";
import type { Material } from "../lib/types";
import { signedUrl, supabase } from "../lib/supabase";
import { withHighlighter } from "../lib/highlighter";
import { Icon, Modal } from "./ui";
import { googleEmbed } from "../lib/google";

function youtubeEmbed(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

export async function materialUrl(m: Material) {
  if (m.kind === "page") return "page";
  if (m.kind === "url") return m.url ?? "";
  return m.storage_path ? signedUrl(m.storage_path) : "";
}

export default function FileViewer({ m, onClose }: { m: Material; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { materialUrl(m).then(setUrl).catch((e) => setErr(e.message)); }, [m]);
  // web-page guides can also carry the original presentation as a PDF to download
  const [dl, setDl] = useState<string | null>(null);
  useEffect(() => {
    setDl(null);
    if (m.kind === "page" && m.storage_path)
      signedUrl(m.storage_path, 3600, `${m.name.replace(/\s+[—–-]\s+.*$/, "").trim() || "presentation"}.pdf`).then(setDl).catch(() => {});
  }, [m]);

  // personal highlights in web-page guides: loaded from and saved to the reader's own account
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (m.kind !== "page") return;
    let uid: string | null = null, saved: unknown[] = [], ready = false, timer: any;
    const init = () => frame.current?.contentWindow?.postMessage({ __hl: 1, type: "init", items: saved }, "*");
    (async () => {
      const { data: u } = await supabase.auth.getUser(); uid = u.user?.id ?? null;
      if (uid) { const { data } = await supabase.from("material_highlights").select("items").eq("user_id", uid).eq("material_id", m.id).maybeSingle(); saved = (data?.items as unknown[]) ?? []; }
      if (ready) init();
      ready = true;
    })();
    const onMsg = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || !e.data?.__hl) return;
      if (e.data.type === "ready") { if (ready) init(); else ready = true; }
      if (e.data.type === "save" && uid) {
        clearTimeout(timer);
        const items = e.data.items;
        timer = setTimeout(() => supabase.from("material_highlights").upsert({ user_id: uid, material_id: m.id, items, updated_at: new Date().toISOString() }).then(() => {}), 300);
      }
    };
    window.addEventListener("message", onMsg);
    return () => { window.removeEventListener("message", onMsg); clearTimeout(timer); };
  }, [m]);

  // on the whole screen a guide enlarges its pages, so it needs to know
  useEffect(() => {
    if (m.kind !== "page") return;
    const tell = () => frame.current?.contentWindow?.postMessage({ __hl: 1, type: "full", on: document.fullscreenElement === frame.current }, "*");
    document.addEventListener("fullscreenchange", tell);
    return () => document.removeEventListener("fullscreenchange", tell);
  }, [m]);

  let body = <div className="center" style={{ minHeight: 0, flex: 1 }}><div className="spin" /></div>;
  if (err) body = <div className="center" style={{ flex: 1, color: "#fff" }}>{err}</div>;
  else if (url) {
    if (m.kind === "page") body = <iframe ref={frame} className="viewer-frame book" title={m.name} onLoad={(e) => (e.currentTarget as HTMLIFrameElement).contentWindow?.focus()} srcDoc={withHighlighter(m.html ?? "")} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" />;
    else if (m.kind === "image") body = <img className="viewer-img" src={url} alt={m.name} />;
    else if (m.kind === "pdf") body = <iframe className="viewer-frame" src={url} title={m.name} />;
    else if (["pptx", "xlsx", "docx"].includes(m.kind))
      body = <iframe className="viewer-frame" title={m.name} src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`} />;
    else if (m.kind === "url") {
      const embed = youtubeEmbed(url) ?? googleEmbed(url);
      body = <iframe className="viewer-frame" title={m.name} src={embed ?? url} allow="autoplay; encrypted-media; fullscreen" />;
    } else body = <div className="center" style={{ flex: 1, color: "#fff" }}>No preview for this file type. Use “Open”.</div>;
  }

  return (
    <Modal wide title={m.name} onClose={onClose}
      foot={m.kind === "page" ? <>
        {document.fullscreenEnabled && <button className="btn sm" style={{ marginRight: "auto" }} onClick={() => { frame.current?.requestFullscreen().then(() => frame.current?.contentWindow?.focus()).catch(() => {}); }}>⛶ Full screen</button>}
        {m.storage_path && (dl ? <a className="btn sm fill" href={dl} download>⬇ Download PDF</a> : <span className="btn sm fill" aria-disabled>Preparing PDF…</span>)}
        <button className="btn sm quiet" onClick={onClose}>Close</button>
      </> : <>
        {m.kind === "url" && <span className="muted small" style={{ marginRight: "auto" }}>{googleEmbed(m.url ?? "") ? "Not showing? The file must be shared as “Anyone with the link”." : "Some websites block previews — open them in a new tab."}</span>}
        {url && <a className="btn sm" href={url} target="_blank" rel="noreferrer">{Icon.ext} Open</a>}
        <button className="btn sm quiet" onClick={onClose}>Close</button>
      </>}>
      {body}
    </Modal>
  );
}
