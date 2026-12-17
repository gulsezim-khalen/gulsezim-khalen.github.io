import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Task, VocabItem } from "../lib/types";
import { shuffle, speak } from "../lib/vocab";
import { speakerIcon } from "./VocabEditor";
import { Icon, useToast } from "./ui";

const PASS = 0.8;
type Q = { item: VocabItem; type: "choose" | "type" | "listen"; options: VocabItem[] };
/** Kazakh first, then Russian — the way the words are shown everywhere. */
const Tr = ({ it }: { it: VocabItem }) => <span className="tr2">{it.translation_kk && <span className="kk">{it.translation_kk}</span>}{it.translation && <span className="ru">{it.translation}</span>}{!it.translation_kk && !it.translation && <span>{it.example || "—"}</span>}</span>;

/** Student vocabulary: list with pronunciation, flashcards, and a test that completes the "learn the words" task. */
export default function VocabStudy({ items, task, onPassed, personal, studentId }: { items: VocabItem[]; task?: Task | null; onPassed?: () => void; personal?: boolean; studentId?: string | null }) {
  const { profile, isAdmin } = useAuth();
  const toast = useToast();
  const [mode, setMode] = useState<"list" | "cards" | "test">("list");
  const [known, setKnown] = useState<Set<string>>(new Set());

  useEffect(() => {
    const who = isAdmin ? studentId : profile?.id;   // a teacher sees the chosen student's progress, read only
    if (!who || !items.length) return;
    if (personal) { setKnown(new Set(items.filter((x: any) => x.known).map((x) => x.id))); return; }
    supabase.from("vocab_progress").select("item_id,known").eq("student_id", who).in("item_id", items.map((x) => x.id))
      .then(({ data }) => setKnown(new Set((data ?? []).filter((x: any) => x.known).map((x: any) => x.item_id))));
  }, [items.map((x) => x.id).join(), profile?.id, studentId]);

  async function mark(it: VocabItem, k: boolean) {
    const s = new Set(known); k ? s.add(it.id) : s.delete(it.id); setKnown(s);
    if (isAdmin || !profile) return;
    if (personal) { await supabase.from("student_words").update({ known: k }).eq("id", it.id); return; }
    await supabase.from("vocab_progress").upsert({ student_id: profile.id, item_id: it.id, known: k, updated_at: new Date().toISOString() });
  }

  if (!items.length) return null;
  return (
    <div className="stack">
      <div className="row between">
        <div className="tabs">
          <button className={mode === "list" ? "on" : ""} onClick={() => setMode("list")}>Words</button>
          {!isAdmin && <button className={mode === "cards" ? "on" : ""} onClick={() => setMode("cards")}>Flashcards</button>}
          {!isAdmin && <button className={mode === "test" ? "on" : ""} onClick={() => setMode("test")}>Test</button>}
        </div>
        {(!isAdmin || studentId) && <span className="muted small">{known.size} / {items.length} {isAdmin ? "marked as known by the student" : "known"}</span>}
      </div>
      {mode === "list" && <WordList items={items} known={known} onMark={mark} personal={personal} />}
      {mode === "cards" && <Cards items={items} known={known} onMark={mark} />}
      {mode === "test" && <Test items={items} onDone={async (score) => {
        if (score >= PASS && task && profile && !isAdmin) {
          const { error } = await supabase.from("task_answers").upsert(
            { task_id: task.id, student_id: profile.id, done: true, answers: [String(Math.round(score * 100))], submitted_at: new Date().toISOString() },
            { onConflict: "task_id,student_id" });
          if (error) toast(error.message); else { toast("Vocabulary task completed ✓"); onPassed?.(); }
        }
      }} />}
    </div>
  );
}

function Say({ it, small }: { it: VocabItem; small?: boolean }) {
  return (
    <span className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
      <button className={`say ${small ? "" : "lg"}`} title="British pronunciation" onClick={(e) => { e.stopPropagation(); speak(it.word, "uk", it.audio_uk); }}>{speakerIcon}UK</button>
    </span>
  );
}

/** Bookmark a lesson word into the student's own dictionary. */
function SaveWord({ it }: { it: VocabItem }) {
  const { profile } = useAuth();
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  return (
    <button className={`bookmark ${saved ? "on" : ""}`} title="Save to my dictionary" disabled={saved} onClick={async () => {
      if (!profile) return;
      const { error } = await supabase.from("student_words").insert({ student_id: profile.id, word: it.word, ru: it.translation, kk: it.translation_kk ?? "" });
      if (error) return toast(error.message);
      setSaved(true); toast("Saved to My dictionary");
    }}>
      <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
    </button>
  );
}

function WordList({ items, known, onMark, personal }: { items: VocabItem[]; known: Set<string>; onMark: (it: VocabItem, k: boolean) => void; personal?: boolean }) {
  const { isAdmin } = useAuth();
  return (
    <div className="vocab-list">
      {items.map((it) => (
        <div key={it.id} className={`vocab-row ${known.has(it.id) ? "known" : ""}`}>
          <div className="vhead">
            <div className="vw">
              <b>{it.word}</b>
              {it.ipa && <span className="ipa">{it.ipa}</span>}
              <Say it={it} small />
            </div>
            {!isAdmin ? <label className="check vk"><input type="checkbox" checked={known.has(it.id)} onChange={(e) => onMark(it, e.target.checked)} /> <span className="small">I know it</span></label>
              : known.has(it.id) && <span className="pill ok vk">Knows it</span>}
          </div>
          {it.translation_kk && <div className="vt kk"><span className="lang">KZ</span>{it.translation_kk}</div>}
          {it.translation && <div className="vt"><span className="lang">RU</span>{it.translation}</div>}
          {it.example && <div className="vx">“{it.example}”</div>}
          {!isAdmin && !personal && <SaveWord it={it} />}
        </div>
      ))}
    </div>
  );
}

function Cards({ items, known, onMark }: { items: VocabItem[]; known: Set<string>; onMark: (it: VocabItem, k: boolean) => void }) {
  const [onlyNew, setOnlyNew] = useState(true);
  const pool = useMemo(() => {
    const p = onlyNew ? items.filter((x) => !known.has(x.id)) : items;
    return shuffle(p.length ? p : items);
  }, [onlyNew, items.length]);
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const it = pool[i % pool.length];
  useEffect(() => { if (it) speak(it.word, "uk", it.audio_uk); }, [it?.id]);
  if (!it) return null;
  const next = () => { setFlip(false); setI(i + 1); };
  return (
    <div className="stack" style={{ alignItems: "center" }}>
      <label className="check"><input type="checkbox" checked={onlyNew} onChange={(e) => { setOnlyNew(e.target.checked); setI(0); }} /> <span className="small">Only words I don't know yet</span></label>
      <div className="flash-stage">
      {pool.length > 1 && <button className="ghost-card left" aria-label="Previous word" onClick={() => { setFlip(false); setI(i - 1 + pool.length); }}>{pool[(i - 1 + pool.length) % pool.length].word}</button>}
      <div key={i} className={`flash slide-in ${flip ? "flipped" : ""}`} onClick={() => setFlip(!flip)}>
        <div className="face front">
          <span className="muted small">{(i % pool.length) + 1} / {pool.length}</span>
          <div className="fw">{it.word}</div>
          {it.ipa && <div className="ipa">{it.ipa}</div>}
          <Say it={it} />
          <span className="muted small" style={{ marginTop: "auto" }}>Tap to see the translation</span>
        </div>
        <div className="face back">
          {it.translation_kk && <div className="ft kk">{it.translation_kk}</div>}
          <div className="ft" style={it.translation_kk ? { marginTop: 0, fontSize: 19, fontWeight: 500 } : undefined}>{it.translation || "—"}</div>
          {it.example && <div className="vx">“{it.example}”</div>}
          <span className="muted small" style={{ marginTop: "auto" }}>{it.word}</span>
        </div>
      </div>
      {pool.length > 1 && <button className="ghost-card right" aria-label="Next word" onClick={next}>{pool[(i + 1) % pool.length].word}</button>}
      </div>
      <div className="row">
        <button className="btn quiet" onClick={() => { onMark(it, false); next(); }}>Still learning</button>
        <button className="btn fill" onClick={() => { onMark(it, true); next(); }}>{Icon.check} I know it</button>
      </div>
    </div>
  );
}

function makeTest(items: VocabItem[]): Q[] {
  const n = Math.min(items.length, 12);
  return shuffle(items).slice(0, n).map((item, k) => {
    const type: Q["type"] = items.length < 4 ? "type" : (["choose", "type", "listen"] as const)[k % 3];
    const others = shuffle(items.filter((x) => x.id !== item.id)).slice(0, 3);
    const options = type === "type" ? [] : shuffle([item, ...others]);
    return { item, type, options };
  });
}
const norm = (s: string) => s.trim().toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ");

function Test({ items, onDone }: { items: VocabItem[]; onDone: (score: number) => void }) {
  const [qs, setQs] = useState(() => makeTest(items));
  const [k, setK] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [finished, setFinished] = useState(false);
  const q = qs[k];
  useEffect(() => { if (q?.type === "listen") speak(q.item.word, "uk", q.item.audio_uk); }, [k]);

  const answer = q?.item.id;
  const correct = picked !== null && (q.type === "type" ? norm(picked) === norm(q.item.word) : picked === answer);
  function check(v: string) { if (picked !== null) return; setPicked(v); const ok = q.type === "type" ? norm(v) === norm(q.item.word) : v === answer; if (ok) setRight(right + 1); }
  function next() {
    if (k + 1 >= qs.length) { setFinished(true); onDone(right / qs.length); return; }
    setK(k + 1); setPicked(null); setTyped("");
  }
  if (finished) {
    const pct = Math.round((right / qs.length) * 100);
    return (
      <div className="card" style={{ textAlign: "center" }}>
        <div className="band" style={{ margin: "0 auto 10px", width: 84, height: 84, fontSize: 28 }}>{pct}%</div>
        <h3>{pct >= PASS * 100 ? "Great — you know these words!" : "Almost there — practise once more"}</h3>
        <p className="muted">{right} of {qs.length} correct. {pct >= PASS * 100 ? "" : `You need ${PASS * 100}% to pass.`}</p>
        <button className="btn fill" style={{ marginTop: 12 }} onClick={() => { setQs(makeTest(items)); setK(0); setRight(0); setPicked(null); setTyped(""); setFinished(false); }}>Try again</button>
      </div>
    );
  }
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 10 }}>
        <span className="muted small">Question {k + 1} of {qs.length}</span>
        <div className="progress" style={{ width: 160 }}><i style={{ width: `${(k / qs.length) * 100}%` }} /></div>
      </div>
      {q.type === "choose" && <>
        <p className="muted small">Choose the translation</p>
        <div className="row" style={{ margin: "6px 0 14px" }}><h2 style={{ margin: 0 }}>{q.item.word}</h2><Say it={q.item} small /></div>
      </>}
      {q.type === "listen" && <>
        <p className="muted small">Listen and choose the word you hear</p>
        <div style={{ margin: "6px 0 14px" }}><Say it={q.item} /></div>
      </>}
      {q.type === "type" && <>
        <p className="muted small">Write the English word</p>
        <h2 className="tr-q" style={{ margin: "6px 0 14px" }}><Tr it={q.item} /></h2>
      </>}
      {q.type === "type" ? (
        <form onSubmit={(e) => { e.preventDefault(); picked === null ? check(typed) : next(); }} className="row">
          <input className="input" autoFocus style={{ flex: 1 }} value={typed} disabled={picked !== null} onChange={(e) => setTyped(e.target.value)} placeholder="Type the word…" />
          {picked === null && <button className="btn fill sm">Check</button>}
        </form>
      ) : (
        <div className="grid g2" style={{ gap: 8 }}>
          {q.options.map((o) => (
            <button key={o.id} className={`opt ${picked !== null && o.id === answer ? "right" : ""} ${picked === o.id && o.id !== answer ? "wrong" : ""}`} disabled={picked !== null} onClick={() => check(o.id)}>
              {q.type === "choose" ? <Tr it={o} /> : o.word}
            </button>
          ))}
        </div>
      )}
      {picked !== null && (
        <div className="row between" style={{ marginTop: 14 }}>
          <span className={correct ? "pill ok" : "pill bad"}>{correct ? "Correct" : `Answer: ${q.item.word} — ${[q.item.translation_kk, q.item.translation].filter(Boolean).join(" / ")}`}</span>
          <button className="btn fill sm" autoFocus onClick={next}>{k + 1 >= qs.length ? "See result" : "Next"}</button>
        </div>
      )}
    </div>
  );
}
