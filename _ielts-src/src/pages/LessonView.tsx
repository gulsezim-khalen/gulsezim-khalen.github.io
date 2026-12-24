import { spaceOf, useEntitySpace } from "../lib/space";
import { confetti } from "../lib/confetti";
import { BOOKS, engnovateUrl, rawToBand, testForWeek, type Skill } from "../lib/practice";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { ClassSession, VocabItem, Lesson, LessonLink, Material, Task, TaskAnswer, WritingDoc } from "../lib/types";
import FileViewer from "../components/FileViewer";
import LessonNav from "../components/LessonNav";
import ClassBar from "../components/ClassBar";
import { TaskImages } from "../components/TaskImages";
import VocabStudy from "../components/VocabStudy";
import { QuizRunner } from "../components/Quiz";
import { dueFor, loadSchedule, sessionForLesson } from "../lib/sessions";
import { googleEmbed, googleKind } from "../lib/google";
import { addRecent } from "../lib/recent";
import { Deadline, FileIcon, Icon, SectionPill, Spinner, fmtDate, useToast, DoneCheck, Odometer } from "../components/ui";

const weekOf = (title: string) => { const m = /^W(\d+)\./.exec(title); return m ? +m[1] : null; };

/** A full Reading/Listening test: the student must say which test and how many answers were right; the band follows. */
function ScoreTask({ t, a, readOnly, week, onSave }: {
  t: Task; a?: TaskAnswer; readOnly: boolean; week: number | null;
  onSave: (r: { skill: Skill; book: number; test: number; raw: number; band: number }) => Promise<boolean | undefined>;
}) {
  const skill: Skill = t.skill === "listening" ? "listening" : "reading";
  const prev = (a?.answers ?? {}) as unknown as { book?: number; test?: number; raw?: number };
  const sug = testForWeek(week ?? 1);
  const [book, setBook] = useState(prev.book ?? sug.book);
  const [test, setTest] = useState(prev.test ?? sug.test);
  const [raw, setRaw] = useState(prev.raw != null ? String(prev.raw) : "");
  const [edit, setEdit] = useState(a?.score == null);
  const [busy, setBusy] = useState(false);
  const n = Number(raw);
  const valid = raw !== "" && Number.isInteger(n) && n >= 0 && n <= 40;
  if (a?.score != null && !edit) return (
    <div className="score-done">
      <span>Cambridge {prev.book} · Test {prev.test}</span>
      <DoneCheck /><b>{prev.raw}/40</b><span className="muted">→</span><span className="band sm"><Odometer value={Number(a.score)} /></span>
      {!readOnly && <button className="btn quiet sm" onClick={() => setEdit(true)}>Change</button>}
    </div>
  );
  if (readOnly) return <p className="muted small" style={{ marginTop: 10 }}>The student will enter their score here (correct answers out of 40 → IELTS band).</p>;
  return (
    <div className="score-form">
      <label className="f">Cambridge book<select className="input" value={book} onChange={(e) => setBook(+e.target.value)}>{BOOKS.map((b) => <option key={b} value={b}>Cambridge {b}</option>)}</select></label>
      <label className="f">Test<select className="input" value={test} onChange={(e) => setTest(+e.target.value)}>{[1, 2, 3, 4].map((x) => <option key={x} value={x}>Test {x}</option>)}</select></label>
      <a className="btn sm" href={engnovateUrl(skill, book, test)} target="_blank" rel="noreferrer">{Icon.ext} Open this test</a>
      <label className="f">Correct answers<input className={`input ${raw === "" ? "" : valid ? "good" : "bad"}`} type="number" min={0} max={40} placeholder="0–40" value={raw} onChange={(e) => setRaw(e.target.value)} />
        {raw !== "" && !valid && <span className="field-msg">A whole number from 0 to 40</span>}</label>
      <div className="score-band">{valid ? <>IELTS band <span className="band sm"><Odometer value={rawToBand(skill, n)} /></span></> : <span className="muted small">Your band appears here</span>}</div>
      <button className="btn fill sm" disabled={!valid || busy} onClick={async () => {
        setBusy(true);
        if (await onSave({ skill, book, test, raw: n, band: rawToBand(skill, n) })) setEdit(false);
        setBusy(false);
      }}>{busy ? "Saving…" : "Save my score"}</button>
      <p className="muted small" style={{ flexBasis: "100%", margin: 0 }}>The task counts as done only after you save your score. It also goes into your results and progress.</p>
    </div>
  );
}

export default function LessonView() {
  const { id } = useParams<{ id: string }>();
  const { profile, isAdmin } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [sp] = useSearchParams();
  // a teacher can open a lesson "as" one student to see that student's answers (read only)
  const reviewId = isAdmin ? sp.get("student") : null;
  const who = isAdmin ? reviewId : profile?.id ?? null;
  const [reviewee, setReviewee] = useState<{ id: string; full_name: string | null; username: string | null } | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  useEntitySpace(lesson ? spaceOf(lesson.course) : null);
  const [links, setLinks] = useState<LessonLink[]>([]);
  const [mats, setMats] = useState<Material[]>([]);
  const [waiting, setWaiting] = useState(0); // files that open after the class
  const [tasks, setTasks] = useState<Task[]>([]);
  const [answers, setAnswers] = useState<Record<string, TaskAnswer>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [docs, setDocs] = useState<Record<string, WritingDoc>>({});
  const [view, setView] = useState<Material | null>(null);
  const [missing, setMissing] = useState(false);
  const [session, setSession] = useState<ClassSession | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [vocab, setVocab] = useState<VocabItem[]>([]);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [knownN, setKnownN] = useState(0);

  async function load() {
    const { data: l } = await supabase.from("lessons").select("*").eq("id", id).maybeSingle();
    if (!l) { setMissing(true); return; }
    supabase.from("vocab_items").select("*").eq("lesson_id", id).order("position").then(({ data }) => setVocab((data ?? []) as VocabItem[]));
    const [ln, lm, t] = await Promise.all([
      supabase.from("lesson_links").select("*").eq("lesson_id", id).order("position"),
      supabase.from("lesson_materials").select("position, materials(*)").eq("lesson_id", id).order("position"),
      supabase.from("tasks").select("*").eq("lesson_id", id).order("position"),
    ]);
    setLesson(l as Lesson);
    if (!isAdmin) supabase.rpc("files_after_class", { l: id }).then(({ data }) => setWaiting(Number(data) || 0));
    if (!reviewId) addRecent(profile?.id, { path: `/lessons/${id}`, title: (l as Lesson).title, kind: "lesson" });
    setLinks((ln.data ?? []) as LessonLink[]);
    setMats((lm.data ?? []).map((x: any) => x.materials).filter(Boolean));
    const ts = (t.data ?? []) as Task[];
    setTasks(ts);
    if (!isAdmin && profile) { const sch = await loadSchedule(profile.id); setSession(sessionForLesson(id!, sch.sessions)); setDue(dueFor(id!, sch)); }
    if (reviewId) {
      supabase.from("profiles").select("id,full_name,username").eq("id", reviewId).single().then(({ data }) => setReviewee(data as any));
      const { data: vi } = await supabase.from("vocab_items").select("id").eq("lesson_id", id);
      const vids = (vi ?? []).map((x: any) => x.id);
      if (vids.length) supabase.from("vocab_progress").select("item_id", { count: "exact", head: true }).eq("student_id", reviewId).eq("known", true).in("item_id", vids).then(({ count }) => setKnownN(count ?? 0));
    }
    if (who && ts.length) {
      const ids = ts.map((x) => x.id);
      const [a, d] = await Promise.all([
        supabase.from("task_answers").select("*").eq("student_id", who).in("task_id", ids),
        supabase.from("writing_docs").select("id,task_id,status,word_count,submitted_at").eq("student_id", who).in("task_id", ids),
      ]);
      supabase.from("task_comments").select("task_id,comment").eq("student_id", who).in("task_id", ids)
        .then(({ data }) => setComments(Object.fromEntries((data ?? []).map((c: any) => [c.task_id, c.comment]))));
      const am: Record<string, TaskAnswer> = {};
      (a.data ?? []).forEach((x: any) => (am[x.task_id] = x));
      setAnswers(am);
      const dm: Record<string, WritingDoc> = {};
      (d.data ?? []).forEach((x: any) => (dm[x.task_id] = x));
      setDocs(dm);
      const aIds = (a.data ?? []).map((x: any) => x.id);
      if (aIds.length) {
        const { data: r } = await supabase.from("answer_reviews").select("answer_id,feedback").in("answer_id", aIds);
        const fm: Record<string, string> = {};
        (r ?? []).forEach((x: any) => { const ans = (a.data ?? []).find((y: any) => y.id === x.answer_id); if (ans) fm[ans.task_id] = x.feedback; });
        setFeedback(fm);
      }
    }
  }
  useEffect(() => { load(); }, [id, profile?.id, reviewId]);

  async function openWriting(t: Task) {
    if (isAdmin) {
      const d = docs[t.id];
      if (reviewId && d) return nav(`/writing/${d.id}`);
      return toast(reviewId ? "The student hasn't started this writing yet." : "Students write here. Open the lesson from a student's page to see their work.");
    }
    let doc = docs[t.id];
    if (!doc) {
      const { data, error } = await supabase.from("writing_docs").insert({ student_id: profile!.id, task_id: t.id, title: t.title }).select().single();
      if (error) {
        const { data: ex } = await supabase.from("writing_docs").select("*").eq("student_id", profile!.id).eq("task_id", t.id).single();
        if (!ex) return toast(error.message);
        doc = ex as WritingDoc;
      } else doc = data as WritingDoc;
    }
    nav(`/writing/${doc.id}`);
  }

  async function saveComment(t: Task, text: string) {
    const { error } = await supabase.from("task_comments").upsert({ task_id: t.id, student_id: reviewId, comment: text, updated_at: new Date().toISOString() });
    if (error) return toast(error.message);
    setComments({ ...comments, [t.id]: text });
    toast(text.trim() ? "Comment saved — the student sees it under this task" : "Comment removed");
  }

  async function saveAnswer(t: Task, patch: Partial<TaskAnswer>) {
    const cur = answers[t.id];
    const row = { task_id: t.id, student_id: profile!.id, answers: cur?.answers ?? [], done: cur?.done ?? false, submitted_at: cur?.submitted_at ?? null, ...patch };
    const { data, error } = await supabase.from("task_answers").upsert(row, { onConflict: "task_id,student_id" }).select().single();
    if (error) return toast(error.message);
    setAnswers({ ...answers, [t.id]: data as TaskAnswer });
    return true;
  }


  if (missing) return <div className="empty"><h3>This lesson isn't open for you yet</h3><p>Your teacher will give you access.</p><Link to="/">Back</Link></div>;
  if (!lesson) return <Spinner />;
  const contentEl = (
    <>
        {lesson.body && (
          <section className="card plain">
            <div className="step-label"><i>01</i><h3>{["Listening", "Reading"].includes(lesson.section) ? "Explanation & lifehacks" : "Study before class"}</h3></div>
            <div className="prose" dangerouslySetInnerHTML={{ __html: lesson.body }} />
          </section>
        )}

        {(mats.length > 0 || links.length > 0 || waiting > 0) && (
          <section className="card plain">
            <div className="step-label"><i>02</i><h3>Materials</h3></div>
            <div className="list">
              {mats.map((m) => (
                <a key={m.id} href="#" onClick={(e) => { e.preventDefault(); setView(m); }}>
                  <FileIcon kind={m.kind} /><span className="grow"><b>{m.name}</b><span className="muted small">{isAdmin && m.after_class ? "Click to view · students see it after the class" : "Click to view"}</span></span>{Icon.eye}
                </a>
              ))}
              {waiting > 0 && <div><FileIcon kind="page" /><span className="grow"><b>Class presentation</b><span className="muted small">It opens here after your class, so you can go over it again.</span></span></div>}
              {links.map((l) => googleEmbed(l.url) ? (
                <a key={l.id} href="#" onClick={(e) => { e.preventDefault(); setView({ id: l.id, name: l.title || googleKind(l.url) || "Link", kind: "url", url: l.url, storage_path: null, size: null, mime: null, folder: "", created_at: "" }); }}>
                  <FileIcon kind="url" /><span className="grow"><b>{l.title || l.url}</b><span className="muted small">{googleKind(l.url)} · click to view</span></span>{Icon.eye}
                </a>
              ) : (
                <a key={l.id} href={l.url} target="_blank" rel="noreferrer">
                  <FileIcon kind="url" /><span className="grow"><b>{l.title || l.url}</b><span className="muted small">{l.url}</span></span>{Icon.ext}
                </a>
              ))}
            </div>
          </section>
        )}

        {vocab.length > 0 && (
          <section className="card plain" id="vocab">
            <div className="step-label"><i>03</i><h3>Vocabulary · {vocab.length} word{vocab.length === 1 ? "" : "s"}</h3></div>
            <VocabStudy items={vocab} task={tasks.find((t) => t.kind === "vocab")} onPassed={load} studentId={reviewId} />
          </section>
        )}

    </>
  );
  const allDone = tasks.length > 0 && tasks.every((t) =>
    t.kind === "writing" ? docs[t.id] && docs[t.id].status !== "draft" : t.kind === "score" ? answers[t.id]?.score != null : t.kind === "check" || t.kind === "vocab" ? answers[t.id]?.done : answers[t.id]?.submitted_at);

  return (
    <div style={{ maxWidth: 940 }}>
      <LessonNav lessonId={lesson.id} top studentId={reviewId} studentName={reviewee?.full_name || reviewee?.username || undefined} />
      {isAdmin && (
        <div className={`review-bar ${reviewId ? "on" : ""}`}>
          {reviewId
            ? <><span>Viewing <b>{reviewee?.full_name || reviewee?.username || "the student"}</b>'s work — read only: answers, scores and mistakes.</span>
                </>
            : <span>Teacher preview — answers are shown. To see a student's answers, open this lesson from the student's page (Course tab).</span>}
        </div>
      )}
      <div className="lesson-hero">
        <div className="row between">
          <div className="row"><SectionPill s={lesson.section} />{lesson.topic && <span className="pill ghost topic">{lesson.topic}</span>}</div>
          {isAdmin ? (!reviewId && <Link className="btn sm" to={`/lessons/${lesson.id}/edit`}>{Icon.edit} Edit lesson</Link>) : <Deadline date={due} done={allDone} />}
        </div>
        <h1 style={{ marginTop: 16 }}>{lesson.title}</h1>
        {lesson.summary && <p className="lede">{lesson.summary}</p>}
        {session && <ClassBar session={session} lesson={lesson} />}
        {tasks.length > 0 && !isAdmin && <p className="muted small" style={{ marginTop: 10 }}>{session ? "Complete all homework before class starts." : due ? "Self-study: finish it before the due date." : "Complete the homework before your next class."}</p>}
      </div>

      <div className="stack lg">
        {reviewId && (() => {
          const doneN = tasks.filter((t) => t.kind === "writing" ? docs[t.id] && docs[t.id].status !== "draft" : t.kind === "score" ? answers[t.id]?.score != null : t.kind === "check" || t.kind === "vocab" ? answers[t.id]?.done : answers[t.id]?.submitted_at).length;
          const quiz = tasks.find((t) => t.kind === "quiz"); const vt = tasks.find((t) => t.kind === "vocab");
          const wt = tasks.find((t) => t.kind === "writing"); const wd = wt ? docs[wt.id] : undefined;
          return (
            <div className="review-sum">
              <div><b>{doneN}/{tasks.length}</b><span>tasks done</span></div>
              {quiz && <div><b>{answers[quiz.id]?.submitted_at ? `${answers[quiz.id]?.score ?? 0}%` : "—"}</b><span>grammar exercise</span></div>}
              {vt && <div><b>{answers[vt.id]?.done ? `${answers[vt.id]?.answers?.[0] ?? "✓"}%` : "—"}</b><span>vocabulary test</span></div>}
              {vocab.length > 0 && <div><b>{knownN}/{vocab.length}</b><span>words marked known</span></div>}
              {wt && <div><b>{wd ? (wd.status === "reviewed" ? "Checked" : wd.status === "submitted" ? "To check" : `${wd.word_count ?? 0} w`) : "—"}</b><span>writing</span></div>}
            </div>
          );
        })()}
        {!reviewId && contentEl}
        {tasks.length > 0 && (
          <section>
            <div className="step-label"><i>{vocab.length > 0 ? "04" : "03"}</i><h3>Homework</h3></div>
            {tasks.map((t, i) => {
              const a = answers[t.id];
              const d = docs[t.id];
              return (
                <div className="task" key={t.id}>
                  <div className="row between" style={{ marginBottom: 8 }}>
                    <div className="row"><span className="pill">Task {i + 1}</span><h3>{t.title}</h3></div>
                    {(!isAdmin || reviewId) && t.kind === "quiz" && <span className={`pill ${a?.submitted_at ? "ok" : "ghost"}`}>{a?.submitted_at ? <><DoneCheck />Done · {a.score ?? 0}%</> : "To do"}</span>}
                    {(!isAdmin || reviewId) && t.kind === "vocab" && <span className={`pill ${a?.done ? "ok" : "ghost"}`}>{a?.done ? <><DoneCheck />Passed · {a.answers?.[0] ?? ""}%</> : "To do"}</span>}
                    {(!isAdmin || reviewId) && t.kind === "score" && <span className={`pill ${a?.score != null ? "ok" : "ghost"}`}>{a?.score != null ? <><DoneCheck />Band {Number(a.score).toFixed(1)}</> : "To do"}</span>}
                    {(!isAdmin || reviewId) && t.kind !== "vocab" && t.kind !== "quiz" && t.kind !== "score" && (t.kind === "writing"
                      ? <span className={`pill ${d?.status === "reviewed" ? "ok" : d?.status === "submitted" ? "warn" : "ghost"}`}>{d?.status === "reviewed" ? "Checked" : d?.status === "submitted" ? "Submitted" : d ? "Draft" : "Not started"}</span>
                      : <span className={`pill ${(t.kind === "check" ? a?.done : a?.submitted_at) ? "ok" : "ghost"}`}>{(t.kind === "check" ? a?.done : a?.submitted_at) ? <><DoneCheck />Done</> : "To do"}</span>)}
                  </div>
                  {t.instructions && <div className="prose" dangerouslySetInnerHTML={{ __html: t.instructions }} />}
                  <TaskImages paths={t.images ?? []} />

                  {t.kind === "writing" && (
                    <div className="row" style={{ marginTop: 12 }}>
                      {isAdmin
                        ? (reviewId && d ? <button className="btn fill sm" onClick={() => openWriting(t)}>{Icon.pen} Open the student's work</button> : <span className="muted small">{reviewId ? "Not started yet." : "Students write here."}</span>)
                        : <button className="btn fill sm" onClick={() => openWriting(t)}>{Icon.pen} {d ? (d.status === "draft" ? "Continue writing" : "Open my work") : "Start writing"}</button>}
                      {t.min_words ? <span className="muted small">Minimum {t.min_words} words{d ? ` · you have ${d.word_count}` : ""}</span> : null}
                    </div>
                  )}

                  {t.kind === "quiz" && (
                    <QuizRunner key={a?.id ?? "new"} task={t} answer={a} readOnly={isAdmin} showKey={isAdmin && !reviewId}
                      onSubmit={(vals, score) => saveAnswer(t, { answers: vals, score, done: score >= 80, submitted_at: new Date().toISOString() })} />
                  )}

                  {t.kind === "vocab" && (
                    <div className="row" style={{ marginTop: 10 }}>
                      <button className="btn sm" onClick={() => document.getElementById("vocab")?.scrollIntoView({ behavior: "smooth" })}>Go to the words & test</button>
                      <span className="muted small">Pass the test with 80% or more.</span>
                    </div>
                  )}

                  {t.kind === "score" && (
                    <ScoreTask t={t} a={a} readOnly={isAdmin} week={weekOf(lesson.title)}
                      onSave={async (r) => {
                        const ok = await saveAnswer(t, { answers: r as any, score: r.band, done: true, submitted_at: new Date().toISOString() });
                        if (!ok) return false;
                        const { error } = await supabase.from("practice_results").upsert(
                          { student_id: profile!.id, book: r.book, test: r.test, skill: r.skill, raw: r.raw, band: r.band, week: weekOf(lesson.title), task_id: t.id },
                          { onConflict: "student_id,book,test,skill" });
                        if (error) toast(error.message); else confetti();
                        return true;
                      }} />
                  )}

                  {t.kind === "check" && (
                    <label className={`check ${a?.done ? "on" : ""}`} style={{ marginTop: 10 }}>
                      <input type="checkbox" disabled={isAdmin} checked={!!a?.done} onChange={(e) => saveAnswer(t, { done: e.target.checked, submitted_at: e.target.checked ? new Date().toISOString() : null })} />
                      <span>I've done this</span>
                    </label>
                  )}

                  {t.kind === "questions" && (
                    <QuestionsBlock t={t} a={a} readOnly={isAdmin} feedback={feedback[t.id]}
                      onSave={(vals, submit) => saveAnswer(t, { answers: vals, ...(submit ? { submitted_at: new Date().toISOString() } : {}) })} />
                  )}
                  {reviewId
                    ? <TaskComment key={`${t.id}-${comments[t.id] ?? ""}`} initial={comments[t.id] ?? ""} onSave={(v) => saveComment(t, v)} />
                    : !isAdmin && comments[t.id]?.trim() && <div className="t-comment"><b>Teacher's comment</b><p>{comments[t.id]}</p></div>}
                </div>
              );
            })}
          </section>
        )}
        {reviewId && (
          <details className="card plain review-content">
            <summary>Lesson content — what the student studies</summary>
            <div className="stack lg" style={{ marginTop: 16 }}>{contentEl}</div>
          </details>
        )}
      </div>
      <LessonNav lessonId={lesson.id} studentId={reviewId} studentName={reviewee?.full_name || reviewee?.username || undefined} />
      {view && <FileViewer m={view} onClose={() => setView(null)} />}
    </div>
  );
}

function QuestionsBlock({ t, a, readOnly, feedback, onSave }: {
  t: Task; a?: TaskAnswer; readOnly: boolean; feedback?: string;
  onSave: (v: string[], submit: boolean) => Promise<true | void>;
}) {
  const [vals, setVals] = useState<string[]>(() => t.questions.map((_, i) => a?.answers?.[i] ?? ""));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => { setVals(t.questions.map((_, i) => a?.answers?.[i] ?? "")); }, [a?.id]);
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      {t.questions.map((q, i) => (
        <label className="f" key={i} style={{ textTransform: "none", letterSpacing: 0, fontSize: 14.5, fontWeight: 600, color: "var(--ink)" }}>
          {i + 1}. {q}
          <textarea className="input" disabled={readOnly} value={vals[i]} onChange={(e) => setVals(vals.map((v, j) => (j === i ? e.target.value : v)))} placeholder="Your answer…" />
        </label>
      ))}
      {!readOnly && (
        <div className="row">
          <button className="btn quiet sm" disabled={busy} onClick={async () => { setBusy(true); if (await onSave(vals, false)) toast("Draft saved"); setBusy(false); }}>Save draft</button>
          <button className="btn fill sm" disabled={busy} onClick={async () => { setBusy(true); if (await onSave(vals, true)) toast("Answers submitted"); setBusy(false); }}>{a?.submitted_at ? "Update answers" : "Submit answers"}</button>
          {a?.submitted_at && <span className="muted small">Submitted {fmtDate(a.submitted_at)}</span>}
        </div>
      )}
      {feedback && <div className="note"><b>Teacher's feedback:</b> {feedback}</div>}
    </div>
  );
}


/** The teacher's optional comment under a task (shown to the student). */
function TaskComment({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(initial);
  const [open, setOpen] = useState(!!initial);
  if (!open) return <button className="btn quiet sm" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{Icon.pen} Add a comment</button>;
  return (
    <div className="t-comment edit">
      <b>Your comment for the student</b>
      <textarea className="input" style={{ minHeight: 70 }} placeholder="Optional — what to fix, what was good…" value={v} onChange={(e) => setV(e.target.value)} />
      <div className="row" style={{ gap: 8 }}>
        <button className="btn fill sm" disabled={v === initial} onClick={() => onSave(v)}>Save comment</button>
        {!initial && <button className="btn quiet sm" onClick={() => { setOpen(false); setV(""); }}>Cancel</button>}
      </div>
    </div>
  );
}
