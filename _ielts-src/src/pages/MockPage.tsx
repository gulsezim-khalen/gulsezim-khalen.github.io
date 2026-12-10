import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import { BANDS, type MockTest, type WritingDoc, type WritingReview } from "../lib/types";
import { engnovateUrl, overallBand, rawToBand, writingBand, type Skill } from "../lib/practice";
import { TaskImages } from "../components/TaskImages";
import { Empty, Icon, Spinner, fmtDate, useToast } from "../components/ui";

type Part = "part1" | "part2" | "part3";

/** One mock test: the student takes it, the teacher checks it. */
export default function MockPage() {
  const { id } = useParams<{ id: string }>();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [m, setM] = useState<MockTest | null>(null);
  const [docs, setDocs] = useState<Record<string, WritingDoc>>({});
  const [reviews, setReviews] = useState<Record<string, WritingReview>>({});
  const [audio, setAudio] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);

  async function load() {
    const { data } = await supabase.from("mock_tests").select("*").eq("id", id).maybeSingle();
    if (!data) { setMissing(true); return; }
    const mt = data as MockTest; setM(mt);
    const ids = [mt.task1_doc, mt.task2_doc].filter(Boolean) as string[];
    if (ids.length) {
      const [d, r] = await Promise.all([
        supabase.from("writing_docs").select("id,status,word_count,submitted_at").in("id", ids),
        supabase.from("writing_reviews").select("*").in("doc_id", ids),
      ]);
      setDocs(Object.fromEntries((d.data ?? []).map((x: any) => [x.id, x])));
      setReviews(Object.fromEntries((r.data ?? []).map((x: any) => [x.doc_id, x])));
    }
    const paths = Object.values(mt.speaking_files ?? {});
    if (paths.length) {
      const { data: urls } = await supabase.storage.from("recordings").createSignedUrls(paths, 3600);
      const byPath = Object.fromEntries((urls ?? []).map((u) => [u.path, u.signedUrl]));
      setAudio(Object.fromEntries(Object.entries(mt.speaking_files).map(([k, p]) => [k, byPath[p] ?? ""])));
    }
  }
  useEffect(() => { load(); }, [id]);

  if (missing) return <Empty title="Mock test not found" />;
  if (!m) return <Spinner />;
  const open = m.status === "open" && !isAdmin;
  const shown = m.published || isAdmin;

  async function saveRaw(skill: Skill, raw: number) {
    const patch = skill === "listening" ? { listening_raw: raw, listening_band: rawToBand(skill, raw) } : { reading_raw: raw, reading_band: rawToBand(skill, raw) };
    const { error } = await supabase.from("mock_tests").update(patch).eq("id", m!.id);
    if (error) return toast(error.message);
    toast("Score saved"); load();
  }
  async function submitAll() {
    if (!confirm("Submit the whole mock test? You won't be able to change it after this.")) return;
    for (const d of [m!.task1_doc, m!.task2_doc]) if (d && docs[d]?.status === "draft") await supabase.from("writing_docs").update({ status: "submitted" }).eq("id", d);
    const { error } = await supabase.from("mock_tests").update({ status: "submitted" }).eq("id", m!.id);
    if (error) return toast(error.message);
    toast("Mock test submitted — your teacher will check it"); load();
  }

  const w1 = m.task1_doc ? reviews[m.task1_doc]?.band ?? null : null;
  const w2 = m.task2_doc ? reviews[m.task2_doc]?.band ?? null : null;
  const autoWriting = writingBand(w1, w2);

  return (
    <div style={{ maxWidth: 940 }}>
      <Link to={isAdmin ? `/students/${m.student_id}` : "/mocks"} className="small">← Back</Link>
      <div className="lesson-hero" style={{ marginTop: 10 }}>
        <div className="eyebrow">Mock test · {fmtDate(m.scheduled_at)}</div>
        <h1 style={{ marginTop: 10 }}>{m.title}</h1>
        <p className="lede">Listening and Reading on engnovate.com (enter your score here), Writing and Speaking right here. Your teacher checks Writing and Speaking.</p>
        {shown && m.status === "graded" && <ResultRow m={m} />}
      </div>

      <div className="stack lg">
        {(["listening", "reading"] as const).map((sk, i) => {
          const book = sk === "listening" ? m.listening_book : m.reading_book;
          const test = sk === "listening" ? m.listening_test : m.reading_test;
          const raw = sk === "listening" ? m.listening_raw : m.reading_raw;
          return (
            <section key={sk} className="card plain">
              <div className="step-label"><i>0{i + 1}</i><h3>{sk === "listening" ? "Listening · 30 min" : "Reading · 60 min"}</h3></div>
              {book && test ? <RawBlock skill={sk} book={book} test={test} raw={raw} editable={open} onSave={(n) => saveRaw(sk, n)} /> : <p className="muted">Not set.</p>}
            </section>
          );
        })}

        <section className="card plain">
          <div className="step-label"><i>03</i><h3>Writing · 60 min</h3></div>
          {[{ n: 1, prompt: m.task1_prompt, doc: m.task1_doc, img: m.task1_images, band: w1, min: 150 }, { n: 2, prompt: m.task2_prompt, doc: m.task2_doc, img: [], band: w2, min: 250 }].map((t) => (
            <div key={t.n} className="task">
              <div className="row between"><h3>Task {t.n}</h3>
                {t.doc && docs[t.doc] && <span className="muted small">{docs[t.doc].word_count} words · {docs[t.doc].status}</span>}</div>
              <p className="prose" style={{ whiteSpace: "pre-wrap" }}>{t.prompt}</p>
              <TaskImages paths={t.img} />
              <div className="row" style={{ marginTop: 10 }}>
                {t.doc && <Link className="btn sm fill" to={`/writing/${t.doc}`}>{Icon.pen} {isAdmin ? "Open & check" : open ? "Write Task " + t.n : "Open"}</Link>}
                <span className="muted small">At least {t.min} words.</span>
                {shown && t.band != null && <span className="band sm">{Number(t.band).toFixed(1)}</span>}
              </div>
            </div>
          ))}
        </section>

        <section className="card plain">
          <div className="step-label"><i>04</i><h3>Speaking · 11–14 min</h3></div>
          <p className="muted small" style={{ marginBottom: 12 }}>Record each part in one go, like the real exam. You can re-record until you submit.</p>
          <SpeakingPart m={m} part="part1" title="Part 1 · Introduction (4–5 min)" questions={m.speaking_part1} url={audio.part1} editable={open} onSaved={load} />
          <SpeakingPart m={m} part="part2" title="Part 2 · Long turn (1 min preparation, up to 2 min talk)" cue={m.speaking_part2} url={audio.part2} editable={open} onSaved={load} prep />
          <SpeakingPart m={m} part="part3" title="Part 3 · Discussion (4–5 min)" questions={m.speaking_part3} url={audio.part3} editable={open} onSaved={load} />
        </section>

        {open && (
          <div className="card row between">
            <span className="muted">Done with all four parts? Submit the mock test for checking.</span>
            <button className="btn fill" onClick={submitAll}>{Icon.check} Submit mock test</button>
          </div>
        )}
        {!isAdmin && m.status !== "open" && !m.published && <div className="note">Submitted {fmtDate(m.submitted_at)}. Your teacher will check Writing and Speaking — your band scores will appear here.</div>}
        {!isAdmin && m.published && m.feedback && <div className="card"><h3>Teacher's feedback</h3><p className="prose" style={{ whiteSpace: "pre-wrap" }}>{m.feedback}</p></div>}

        {isAdmin && <Grading m={m} autoWriting={autoWriting} onSaved={load} />}
      </div>
    </div>
  );
}

function ResultRow({ m }: { m: MockTest }) {
  const cell = (label: string, v: number | null) => (
    <div className="mock-score"><span>{label}</span><b>{v != null ? Number(v).toFixed(1) : "—"}</b></div>
  );
  return (
    <div className="row" style={{ marginTop: 18, gap: 10 }}>
      {cell("Listening", m.listening_band)}{cell("Reading", m.reading_band)}{cell("Writing", m.writing_band)}{cell("Speaking", m.speaking_band)}
      <div className="mock-score overall"><span>Overall</span><b>{m.overall_band != null ? Number(m.overall_band).toFixed(1) : "—"}</b></div>
    </div>
  );
}

function RawBlock({ skill, book, test, raw, editable, onSave }: { skill: Skill; book: number; test: number; raw: number | null; editable: boolean; onSave: (n: number) => void }) {
  const [v, setV] = useState(raw != null ? String(raw) : "");
  return (
    <div className="row">
      <span>Cambridge {book} · Test {test}</span>
      <a className="btn sm" href={engnovateUrl(skill, book, test)} target="_blank" rel="noreferrer">{Icon.ext} Open test</a>
      {editable ? <>
        <input className="input" style={{ width: 80 }} type="number" min={0} max={40} placeholder="/40" value={v} onChange={(e) => setV(e.target.value)} />
        <button className="btn sm fill" disabled={v === ""} onClick={() => { const n = Number(v); if (n >= 0 && n <= 40) onSave(n); }}>Save score</button>
      </> : null}
      {raw != null && <><span className="pill ok">{raw}/40</span><span className="band sm">{rawToBand(skill, raw).toFixed(1)}</span></>}
    </div>
  );
}

function SpeakingPart({ m, part, title, questions, cue, url, editable, onSaved, prep }: {
  m: MockTest; part: Part; title: string; questions?: string[]; cue?: string; url?: string; editable: boolean; onSaved: () => void; prep?: boolean;
}) {
  const toast = useToast();
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [prepLeft, setPrepLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        const ext = (r.mimeType || "audio/webm").includes("mp4") ? "m4a" : "webm";
        const path = `${m.id}/${part}.${ext}`;
        setBusy(true);
        const { error } = await supabase.storage.from("recordings").upload(path, blob, { upsert: true, contentType: blob.type });
        if (!error) await supabase.from("mock_tests").update({ speaking_files: { ...m.speaking_files, [part]: path } }).eq("id", m.id);
        setBusy(false);
        if (error) toast(error.message); else { toast("Recording saved"); onSaved(); }
      };
      r.start(); setRec(r); setSecs(0);
      timer.current = window.setInterval(() => setSecs((s) => s + 1), 1000);
    } catch { toast("Allow microphone access in your browser to record"); }
  }
  function stop() { rec?.stop(); setRec(null); if (timer.current) clearInterval(timer.current); }
  function startPrep() {
    setPrepLeft(60);
    const t = window.setInterval(() => setPrepLeft((p) => { if (p === null || p <= 1) { clearInterval(t); start(); return null; } return p - 1; }), 1000);
  }
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="task">
      <h3 style={{ marginBottom: 8 }}>{title}</h3>
      {questions && <ol className="prose" style={{ marginLeft: 20 }}>{questions.map((q, i) => <li key={i}>{q}</li>)}</ol>}
      {cue && <div className="cue-card">{cue}</div>}
      <div className="row" style={{ marginTop: 10 }}>
        {editable && !rec && prepLeft === null && (prep
          ? <><button className="btn sm fill" onClick={startPrep}>Start 1-minute preparation</button><button className="btn sm quiet" onClick={start}>Record now</button></>
          : <button className="btn sm fill" disabled={busy} onClick={start}>● {url ? "Record again" : "Start recording"}</button>)}
        {prepLeft !== null && <span className="pill warn">Preparation: {mmss(prepLeft)} — make notes, recording starts automatically</span>}
        {rec && <><span className="rec-dot" /> <b>{mmss(secs)}</b><button className="btn sm danger" onClick={stop}>■ Stop & save</button></>}
        {busy && <span className="muted small">Uploading…</span>}
        {url && !rec && <audio controls src={url} style={{ height: 36 }} />}
        {!url && !editable && <span className="muted small">No recording.</span>}
      </div>
    </div>
  );
}

function Grading({ m, autoWriting, onSaved }: { m: MockTest; autoWriting: number | null; onSaved: () => void }) {
  const toast = useToast();
  const [speaking, setSpeaking] = useState<number | null>(m.speaking_band);
  const [writing, setWriting] = useState<number | null>(m.writing_band ?? autoWriting);
  const [feedback, setFeedback] = useState(m.feedback ?? "");
  useEffect(() => { if (m.writing_band == null) setWriting(autoWriting); }, [autoWriting]);
  const L = m.listening_raw != null ? rawToBand("listening", m.listening_raw) : null;
  const R = m.reading_raw != null ? rawToBand("reading", m.reading_raw) : null;
  const overall = overallBand([L, R, writing, speaking]);
  async function save(publish: boolean) {
    const { error } = await supabase.from("mock_tests").update({
      listening_band: L, reading_band: R, writing_band: writing, speaking_band: speaking, overall_band: overall, feedback,
      ...(publish ? { status: "graded", published: true } : {}),
    }).eq("id", m.id);
    if (error) return toast(error.message);
    toast(publish ? "Results published to the student" : "Saved"); onSaved();
  }
  const sel = (v: number | null, set: (n: number | null) => void) => (
    <select className="input" value={v ?? ""} onChange={(e) => set(e.target.value ? +e.target.value : null)}>
      <option value="">—</option>{BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
    </select>
  );
  return (
    <section className="card" style={{ borderColor: "var(--orchid)" }}>
      <h3 style={{ marginBottom: 12 }}>Check & publish</h3>
      <div className="grid g4" style={{ gap: 12 }}>
        <div className="mock-score"><span>Listening</span><b>{L?.toFixed(1) ?? "—"}</b></div>
        <div className="mock-score"><span>Reading</span><b>{R?.toFixed(1) ?? "—"}</b></div>
        <label className="f">Writing<span className="hint">Auto from Task 1 & 2 checks: {autoWriting?.toFixed(1) ?? "not checked yet"}</span>{sel(writing, setWriting)}</label>
        <label className="f">Speaking<span className="hint">Listen to the recordings above</span>{sel(speaking, setSpeaking)}</label>
      </div>
      <div className="row" style={{ margin: "14px 0" }}><span className="muted">Overall band:</span><span className="band">{overall?.toFixed(1) ?? "—"}</span></div>
      <label className="f">Feedback for the student<textarea className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} /></label>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn quiet sm" onClick={() => save(false)}>Save draft</button>
        <button className="btn fill" onClick={() => save(true)}>{m.published ? "Update published results" : "Publish results"}</button>
        <span className="muted small">Writing tasks are checked in the editor (Open & check), like homework.</span>
      </div>
    </section>
  );
}
