import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { VocabItem } from "../lib/types";
import { lookupWord, parseList, speak } from "../lib/vocab";
import { Icon, useToast } from "./ui";

export const speakerIcon = (
  <svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></g></svg>
);

/** Teacher's vocabulary list for a lesson: paste, auto-fill pronunciation, edit inline. */
export default function VocabEditor({ lessonId, onCount }: { lessonId: string; onCount?: (n: number) => void }) {
  const toast = useToast();
  const [items, setItems] = useState<VocabItem[]>([]);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.from("vocab_items").select("*").eq("lesson_id", lessonId).order("position");
    setItems((data ?? []) as VocabItem[]); onCount?.((data ?? []).length);
  }
  useEffect(() => { load(); }, [lessonId]);

  async function fill(list: VocabItem[]) {
    const todo = list.filter((x) => !x.ipa || (!x.audio_uk && !x.audio_us));
    for (const [i, it] of todo.entries()) {
      setBusy(`Looking up pronunciation ${i + 1}/${todo.length}: ${it.word}`);
      const r = await lookupWord(it.word);
      if (!r) continue;
      const patch = { ipa: it.ipa || r.ipa, audio_uk: it.audio_uk || r.audio_uk, audio_us: it.audio_us || r.audio_us };
      await supabase.from("vocab_items").update(patch).eq("id", it.id);
    }
    setBusy(null); load();
  }

  async function addAll() {
    const rows = parseList(paste);
    if (!rows.length) return;
    setBusy("Adding words…");
    const start = items.length;
    const { data, error } = await supabase.from("vocab_items")
      .insert(rows.map((r, i) => ({ lesson_id: lessonId, word: r.word, translation: r.translation, translation_kk: r.translation_kk, position: start + i }))).select();
    if (error) { setBusy(null); return toast(error.message); }
    setPaste("");
    await fill((data ?? []) as VocabItem[]);
    toast(`${rows.length} word${rows.length > 1 ? "s" : ""} added`);
  }

  async function update(it: VocabItem, patch: Partial<VocabItem>) {
    setItems(items.map((x) => (x.id === it.id ? { ...x, ...patch } : x)));
  }
  async function persist(it: VocabItem) {
    const { error } = await supabase.from("vocab_items").update({ word: it.word, translation: it.translation, translation_kk: it.translation_kk, ipa: it.ipa, example: it.example }).eq("id", it.id);
    if (error) toast(error.message);
  }
  async function remove(it: VocabItem) {
    await supabase.from("vocab_items").delete().eq("id", it.id);
    load();
  }
  async function move(i: number, d: number) {
    const j = i + d; if (j < 0 || j >= items.length) return;
    const a = [...items]; [a[i], a[j]] = [a[j], a[i]]; setItems(a);
    await Promise.all(a.map((x, k) => supabase.from("vocab_items").update({ position: k }).eq("id", x.id)));
  }

  return (
    <div className="stack">
      <label className="f">Add words<span className="hint">One per line: <code>word — русский — қазақша</code> (also works with “-”, “:” or tabs; Kazakh is optional). Transcription and pronunciation are filled in automatically — check them, the free dictionary is sometimes wrong. Add your own example sentences.</span>
        <textarea className="input" style={{ minHeight: 110, fontFamily: "monospace", fontSize: 13.5 }} placeholder={"outskirts — окраина — қала шеті\nneighbourhood — район — аудан\nsuburb — пригород — қала маңы"} value={paste} onChange={(e) => setPaste(e.target.value)} /></label>
      <div className="row">
        <button className="btn sm fill" disabled={!paste.trim() || !!busy} onClick={addAll}>{Icon.plus} Add words</button>
        {items.some((x) => !x.ipa) && <button className="btn sm quiet" disabled={!!busy} onClick={() => fill(items)}>Fill missing pronunciation</button>}
        {busy && <span className="muted small">{busy}</span>}
        <span className="spacer" /><span className="muted small">{items.length} word{items.length === 1 ? "" : "s"}</span>
      </div>
      {items.length > 0 && (
        <div className="table-wrap">
          <table className="sched vocab-ed">
            <thead><tr><th>Word</th><th>Transcription</th><th></th><th>Русский</th><th>Қазақша</th><th>Example</th><th></th></tr></thead>
            <tbody>{items.map((it, i) => (
              <tr key={it.id}>
                <td><input className="input" value={it.word} onChange={(e) => update(it, { word: e.target.value })} onBlur={() => persist(items[i])} /></td>
                <td><input className="input" style={{ width: 130 }} value={it.ipa} placeholder="/…/" onChange={(e) => update(it, { ipa: e.target.value })} onBlur={() => persist(items[i])} /></td>
                <td className="nowrap">
                  <button className="say" title="British" onClick={() => speak(it.word, "uk", it.audio_uk)}>{speakerIcon}UK</button>
                  <button className="say" title="American" onClick={() => speak(it.word, "us", it.audio_us)}>{speakerIcon}US</button>
                </td>
                <td><input className="input" value={it.translation} onChange={(e) => update(it, { translation: e.target.value })} onBlur={() => persist(items[i])} /></td>
                <td><input className="input" value={it.translation_kk ?? ""} onChange={(e) => update(it, { translation_kk: e.target.value })} onBlur={() => persist(items[i])} /></td>
                <td><input className="input" value={it.example} placeholder="Example sentence" onChange={(e) => update(it, { example: e.target.value })} onBlur={() => persist(items[i])} /></td>
                <td className="nowrap">
                  <button className="icon-btn" title="Move up" onClick={() => move(i, -1)}>{Icon.up}</button>
                  <button className="icon-btn danger" title="Remove" onClick={() => remove(it)}>{Icon.x}</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
