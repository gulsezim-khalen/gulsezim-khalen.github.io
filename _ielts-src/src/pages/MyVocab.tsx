import type React from "react";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Lesson, StudentWord, VocabItem } from "../lib/types";
import { translate } from "../lib/vocab";
import VocabStudy from "../components/VocabStudy";
import { Empty, Icon, Spinner, useToast } from "../components/ui";

/** Topic words from lessons + the student's own dictionary (English → Russian / Kazakh). */
export default function MyVocab() {
  const [tab, setTab] = useState<"mine" | "topics">("mine");
  return (
    <div style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Vocabulary</div>
          <h1>My <em>words</em></h1>
          <p className="lede">Your own dictionary of new words with Russian and Kazakh translations, plus every topic word from your lessons. Learn them with flashcards.</p>
        </div>
        <div className="tabs">
          <button className={tab === "mine" ? "on" : ""} onClick={() => setTab("mine")}>My dictionary</button>
          <button className={tab === "topics" ? "on" : ""} onClick={() => setTab("topics")}>Topic words</button>
        </div>
      </div>
      {tab === "mine" ? <MyDictionary /> : <TopicWords />}
    </div>
  );
}

function TopicWords() {
  const [items, setItems] = useState<VocabItem[] | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [pick, setPick] = useState("all");
  useEffect(() => {
    Promise.all([supabase.from("vocab_items").select("*").order("position"), supabase.from("lessons").select("*").order("created_at")])
      .then(([v, l]) => { setItems((v.data ?? []) as VocabItem[]); setLessons((l.data ?? []) as Lesson[]); });
  }, []);
  if (!items) return <Spinner />;
  // in week order: W1, W2 … W12 (then anything without a week number, by name)
  const wk = (t: string) => { const m = t.match(/^W(\d+)\./); return m ? +m[1] : 999; };
  const withWords = lessons.filter((l) => items.some((x) => x.lesson_id === l.id))
    .sort((a, b) => wk(a.title) - wk(b.title) || a.title.localeCompare(b.title));
  const shown = pick === "all" ? items : items.filter((x) => x.lesson_id === pick);
  if (!items.length) return <Empty title="No topic words yet">They appear when your teacher opens a vocabulary lesson for you.</Empty>;
  return (
    <div className="stack">
      <select className="input" style={{ width: "auto", alignSelf: "flex-start" }} value={pick} onChange={(e) => setPick(e.target.value)}>
        <option value="all">All topics ({items.length} words)</option>
        {withWords.map((l) => <option key={l.id} value={l.id}>{l.title.replace(/^(W\d+)\.\s*Vocabulary:\s*/, "$1 · ")} ({items.filter((x) => x.lesson_id === l.id).length})</option>)}
      </select>
      <VocabStudy key={pick} items={shown} />
    </div>
  );
}

function MyDictionary() {
  const { profile } = useAuth();
  const toast = useToast();
  const [words, setWords] = useState<StudentWord[] | null>(null);
  const [f, setF] = useState({ word: "", ru: "", kk: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [autoFor, setAutoFor] = useState(""); // the word the current translations were made for
  const [mode, setMode] = useState<"edit" | "learn">("edit");

  const load = () => profile && supabase.from("student_words").select("*").eq("student_id", profile.id).order("created_at", { ascending: false })
    .then(({ data }) => setWords((data ?? []) as StudentWord[]));
  useEffect(() => { load(); }, [profile?.id]);

  async function autoTranslate() {
    if (!f.word.trim()) return;
    setBusy(true);
    // always translate the word that is in the box now (the old translation may belong to the previous word)
    const word = f.word.trim();
    const [ru, kk] = await Promise.all([translate(word, "ru"), translate(word, "kk")]);
    setF((cur) => (cur.word.trim() === word ? { ...cur, ru: ru || cur.ru, kk: kk || cur.kk } : cur)); setBusy(false);
    setAutoFor(word);
    if (!ru && !kk) toast("No translation found — type it yourself");
  }
  async function add() {
    if (!f.word.trim() || !profile) return;
    const { error } = await supabase.from("student_words").insert({ student_id: profile.id, word: f.word.trim(), ru: f.ru.trim(), kk: f.kk.trim(), note: f.note.trim() });
    if (error) return toast(error.message);
    setF({ word: "", ru: "", kk: "", note: "" }); setAutoFor(""); load();
  }
  async function save(w: StudentWord, patch: Partial<StudentWord>) {
    setWords((words ?? []).map((x) => (x.id === w.id ? { ...x, ...patch } : x)));
    await supabase.from("student_words").update(patch).eq("id", w.id);
  }

  if (!words) return <Spinner />;
  const asItems: VocabItem[] = words.map((w) => ({ id: w.id, lesson_id: "", word: w.word, translation: w.ru, translation_kk: w.kk, ipa: "", example: w.note, audio_uk: "", audio_us: "", position: 0, known: w.known } as any));
  return (
    <div className="stack lg">
      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Add a new word</h3>
        <div className="grid g4" style={{ gap: 10 }}>
          <label className="f">English<input className="input" placeholder="e.g. long opening hours" value={f.word} onChange={(e) => {
            const word = e.target.value;
            // translations filled in automatically for another word are cleared, so the next translation is fresh
            setF(autoFor && autoFor !== word.trim() ? { ...f, word, ru: "", kk: "" } : { ...f, word });
            if (autoFor && autoFor !== word.trim()) setAutoFor("");
          }} onBlur={() => !f.ru && !f.kk && f.word && autoTranslate()} /></label>
          <label className="f">Русский<input className="input" value={f.ru} onChange={(e) => setF({ ...f, ru: e.target.value })} /></label>
          <label className="f">Қазақша<input className="input" value={f.kk} onChange={(e) => setF({ ...f, kk: e.target.value })} /></label>
          <label className="f">Note or example <span className="hint">optional</span><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn fill sm" disabled={!f.word.trim()} onClick={add}>{Icon.plus} Add to dictionary</button>
          <button className="btn quiet sm" disabled={!f.word.trim() || busy} onClick={autoTranslate}>{busy ? "Translating…" : "Translate automatically"}</button>
          <span className="muted small">Automatic translation is a hint — check it.</span>
        </div>
      </div>

      <div className="row between">
        <h2 style={{ margin: 0 }}>{words.length} word{words.length === 1 ? "" : "s"}</h2>
        {words.length > 0 && <div className="tabs">
          <button className={mode === "edit" ? "on" : ""} onClick={() => setMode("edit")}>List</button>
          <button className={mode === "learn" ? "on" : ""} onClick={() => setMode("learn")}>Learn</button>
        </div>}
      </div>
      {words.length === 0 ? <Empty title="Your dictionary is empty">Add words you don't know — or tap the bookmark next to a topic word.</Empty>
        : mode === "learn" ? <VocabStudy items={asItems} personal /> : (
          <><p className="muted small vocab-hint">Tip: swipe a word to the right to mark it as known.</p>
          <div className="table-wrap">
            <table className="sched vocab-ed">
              <thead><tr><th>English</th><th>Русский</th><th>Қазақша</th><th>Note</th><th className="c">Known</th><th></th></tr></thead>
              <tbody>{words.map((w) => (
                <tr key={w.id} className={w.known ? "done" : ""} {...swipeKnown(() => save(w, { known: !w.known }))}>
                  <td><input className="input" value={w.word} onChange={(e) => save(w, { word: e.target.value })} /></td>
                  <td><input className="input" value={w.ru} onChange={(e) => save(w, { ru: e.target.value })} /></td>
                  <td><input className="input" value={w.kk} onChange={(e) => save(w, { kk: e.target.value })} /></td>
                  <td><input className="input" value={w.note} onChange={(e) => save(w, { note: e.target.value })} /></td>
                  <td className="c"><label className="check" style={{ justifyContent: "center", padding: 4 }}><input type="checkbox" checked={w.known} onChange={(e) => save(w, { known: e.target.checked })} /></label></td>
                  <td><button className="icon-btn danger" title="Remove" onClick={async (e) => {
                    const row = (e.currentTarget as HTMLElement).closest("tr"); row?.classList.add("collapse-out");
                    await Promise.all([supabase.from("student_words").delete().eq("id", w.id), new Promise((r) => setTimeout(r, 280))]); load();
                  }}>{Icon.x}</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div></>
        )}
    </div>
  );
}

/** On a phone: swipe a word to the right to mark it known (or not known again). */
function swipeKnown(onSwipe: () => void) {
  let x0 = 0, y0 = 0, el: HTMLElement | null = null;
  return {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; el = e.currentTarget; },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (!el || Math.abs(dy) > Math.abs(dx) || dx < 0) return;
      el.style.transform = `translateX(${Math.min(dx, 120)}px)`; el.classList.toggle("swipe-ready", dx > 80);
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      const dx = e.changedTouches[0].clientX - x0;
      if (el) { el.style.transform = ""; el.classList.remove("swipe-ready"); }
      if (dx > 80) onSwipe();
    },
  };
}
