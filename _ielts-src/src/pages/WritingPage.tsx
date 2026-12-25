import { confetti } from "../lib/confetti";
import { useEffect, useMemo, useRef, useState } from "react";
import { readShortcuts, showCombo } from "../lib/shortcuts";
import { Link, useParams } from "react-router-dom";
import type { Editor } from "@tiptap/react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import { dueFor, loadSchedule } from "../lib/sessions";
import { BANDS, type Lesson, type Profile, type Task, type WritingDoc, type WritingReview } from "../lib/types";
import { GE_CRITERIA, IELTS_CRITERIA, MARKS, MARK_WORDS, markOf } from "../lib/marks";
import { loadCourses } from "../lib/courses";
import { spaceOf, spacesOf, type Space } from "../lib/space";
import CollabEditor from "../components/CollabEditor";
import { createNotebook, renameNotebook } from "../lib/notebook";
import { TaskImages } from "../components/TaskImages";
import type { SupabaseYProvider } from "../lib/yprovider";
import { HL } from "../components/RichEditor";
import { addRecent } from "../lib/recent";
import { Avatar, Deadline, Icon, Spinner, fmtDate, useToast, Odometer } from "../components/ui";

/** Overall Writing band = average of the 4 criteria, rounded the IELTS way: .25 goes up to .5, .75 up to the next whole band (null until all 4 are set). */
function withOverall(r: Partial<WritingReview>): Partial<WritingReview> {
  const v = IELTS_CRITERIA.map(([k]) => r[k] as number | null | undefined);
  if (v.some((x) => x == null)) return { ...r, band: null };
  const avg = (v as number[]).reduce((a, b) => a + b, 0) / 4;
  return { ...r, band: Math.round(avg * 2 + 1e-9) / 2 };
}

export default function WritingPage() {
  const { id } = useParams<{ id: string }>();
  const { profile, isAdmin, session } = useAuth();
  const keys = useMemo(() => readShortcuts(session?.user.user_metadata), [session]);
  const toast = useToast();
  const [doc, setDoc] = useState<WritingDoc | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [taskOpen, setTaskOpen] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [student, setStudent] = useState<Profile | null>(null);
  const [review, setReview] = useState<Partial<WritingReview>>({ feedback: "" });
  const [missing, setMissing] = useState(false);
  const [due, setDue] = useState<string | null>(null);
  const [words, setWords] = useState(0);
  const api = useRef<{ editor: Editor; provider: SupabaseYProvider } | null>(null);
  const [title, setTitle] = useState("");
  const [scale, setScale] = useState<Space>("ielts"); // IELTS band, or a General English mark from 1 to 5
  const [canSwitch, setCanSwitch] = useState(false);  // a notebook of a student with both courses: the teacher chooses

  async function load() {
    const { data: d } = await supabase.from("writing_docs").select("*").eq("id", id).maybeSingle();
    if (!d) { setMissing(true); return; }
    setDoc(d as WritingDoc);
    let course: string | null = (d as any).mock_id ? "ielts" : null;
    addRecent(profile?.id, { path: `/writing/${id}`, title: d.title || "Writing", kind: "writing" });
    if (d.task_id) {
      const { data: t } = await supabase.from("tasks").select("*").eq("id", d.task_id).single();
      setTask(t as Task);
      if (t) {
        const { data: l } = await supabase.from("lessons").select("*").eq("id", t.lesson_id).single(); setLesson(l as Lesson); course = (l as Lesson | null)?.course ?? course;
        setDue(dueFor(t.lesson_id, await loadSchedule(d.student_id)));
      }
    }
    if ((d as any).mock_id) {
      const { data: mk } = await supabase.from("mock_tests").select("*").eq("id", (d as any).mock_id).single();
      if (mk) {
        const isT1 = mk.task1_doc === d.id;
        setTask({ id: "mock", lesson_id: "", kind: "writing", title: d.title, instructions: `<p style="white-space:pre-wrap">${String(isT1 ? mk.task1_prompt : mk.task2_prompt).replace(/</g, "&lt;")}</p>`,
          questions: [], min_words: isT1 ? 150 : 250, position: 0, images: isT1 ? mk.task1_images : [], quiz: [] });
      }
    }
    const { data: r } = await supabase.from("writing_reviews").select("*").eq("doc_id", id).maybeSingle();
    setReview(r ? (r as WritingReview) : { feedback: "" });
    setTitle(d.title ?? "");
    const spaces = course ? [spaceOf(course)] : isAdmin ? spacesOf(await loadCourses(d.student_id)) : [];
    const marked: Space | null = r?.band != null ? "ielts" : GE_CRITERIA.some(([k]) => r?.[k] != null && Number(r[k]) < 4.5) || markOf(r) != null ? "ge" : null;
    setCanSwitch(!course && spaces.length > 1);
    setScale(course ? spaces[0] : marked ?? (spaces.length === 1 ? spaces[0] : "ielts"));
    if (isAdmin) { const { data: s } = await supabase.from("profiles").select("*").eq("id", d.student_id).single(); setStudent(s as Profile); }
  }
  useEffect(() => { load(); }, [id, isAdmin]);

  if (missing) return <div className="empty"><h3>Document not found</h3><Link to="/">Back</Link></div>;
  if (!doc || !profile) return <Spinner />;
  const me = { name: profile.full_name || profile.username || "User", role: isAdmin ? "teacher" : "student" };

  const ge = scale === "ge";
  const mark = markOf(review);
  const isNotebook = !doc.task_id && !(doc as any).mock_id;
  async function newNotebook(copyText: boolean) {
    try {
      const from = copyText ? (doc!.content_html || review.reviewed_html || "") : undefined;
      const base = isNotebook ? doc!.title : (task?.title ?? doc!.title);
      const id = await createNotebook(doc!.student_id, copyText ? `${base} — rewrite` : undefined, from);
      location.hash = `#/writing/${id}`;
      toast(copyText ? "New notebook with your text — rewrite it" : "New notebook");
    } catch (e: any) { toast(e.message); }
  }
  async function saveTitle() {
    const t = title.trim();
    if (!isNotebook || t === (doc!.title ?? "")) return;
    try { await renameNotebook(doc!.id, t); setDoc({ ...doc!, title: t || "Writing paper" }); if (!t) setTitle("Writing paper"); toast("Name saved"); }
    catch (e: any) { toast(e.message); }
  }
  function onEditorReady(a: { editor: Editor; provider: SupabaseYProvider }) {
    api.current = a;
    const seed = sessionStorage.getItem(`seed:${doc!.id}`);
    if (seed) sessionStorage.removeItem(`seed:${doc!.id}`);
    // fill an empty editor with the starting text (a rewrite), or with saved text that has no live copy yet
    const start = seed || (!(doc as any).ydoc && doc!.content_html ? doc!.content_html : "");
    if (start) setTimeout(() => { if (!a.editor.getText().trim()) a.editor.commands.setContent(start); }, 700);
  }

  async function submit() {
    if (!api.current) return;
    if (task?.min_words && words < task.min_words && !confirm(`You have ${words} words — the minimum is ${task.min_words}. Submit anyway?`)) return;
    if (!confirm("Submit for checking? You won't be able to edit after this.")) return;
    const err = await api.current.provider.save({ status: "submitted" });
    if (err) return toast(err.message);
    toast("Submitted — your teacher will check it");
    confetti();
    load();
  }

  async function saveReview(publish: boolean) {
    if (!api.current) return;
    if (publish && (ge ? mark : review.band) == null) return toast(`Set all 4 criteria first — the overall ${ge ? "mark" : "band"} is their average`);
    await api.current.provider.save();
    const row = {
      doc_id: doc!.id, band: ge ? null : review.band ?? null, task_response: review.task_response ?? null, coherence: review.coherence ?? null,
      lexical: review.lexical ?? null, grammar: review.grammar ?? null, feedback: review.feedback ?? "",
      reviewed_html: api.current.editor.getHTML(), updated_at: new Date().toISOString(),
      ...(publish ? { published: true, published_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabase.from("writing_reviews").upsert(row);
    if (error) return toast(error.message);
    if (publish) {
      await supabase.from("writing_docs").update({ status: "reviewed" }).eq("id", doc!.id);
      if (student && !ge) await supabase.from("profiles").update({ current_band: review.band }).eq("id", student.id);
      toast("Check published — the student can see it now");
    } else toast("Review draft saved (not visible to the student)");
    load();
  }

  async function reopen() {
    if (!confirm("Return this work to the student for rewriting? Your published check will be hidden until you publish again.")) return;
    await supabase.from("writing_docs").update({ status: "draft" }).eq("id", doc!.id);
    await supabase.from("writing_reviews").update({ published: false }).eq("doc_id", doc!.id);
    toast("Returned to the student"); load();
  }

  const header = (
    <div className="page-head" style={{ marginBottom: 20 }}>
      <div>
        <div className="eyebrow">{lesson ? `${lesson.section} · ${lesson.title}` : (doc as any).mock_id ? "Mock test" : "Writing notebook"}</div>
        {isNotebook
          ? <input className="title-input" value={title} placeholder="Writing paper" title="Click to rename" onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
          : <h1 style={{ fontSize: 40 }}>{task?.title ?? doc.title}</h1>}
        <div className="row" style={{ marginTop: 8 }}>
          {isAdmin && student && <span className="row" style={{ gap: 8 }}><Avatar p={student} /><b>{student.full_name || student.username}</b></span>}
          <span className={`pill ${doc.status === "reviewed" ? "ok" : doc.status === "submitted" ? "warn" : "ghost"}`}>
            {doc.status === "reviewed" ? "Checked" : doc.status === "submitted" ? `Submitted ${fmtDate(doc.submitted_at)}` : "Draft"}</span>
          {due && doc.status === "draft" && <Deadline date={due} />}
        </div>
      </div>
      <div className="row">
        {isAdmin && <Link className="btn quiet sm" to={`/students/${doc.student_id}`}>← {student?.full_name?.split(" ")[0] || "Student"}</Link>}
        {lesson && <Link className="btn quiet sm" to={isAdmin ? `/lessons/${lesson.id}?student=${doc.student_id}` : `/lessons/${lesson.id}`}>{Icon.book} Lesson</Link>}
        {!isAdmin && doc.status === "draft" && <button className="btn fill" onClick={submit}>{Icon.check} Submit for checking</button>}
        {isAdmin && doc.status !== "draft" && <button className="btn quiet sm" onClick={reopen}>Return for rewrite</button>}
      </div>
    </div>
  );

  const instructions = task && (task.instructions || task.images?.length) ? (
    <details className="card plain tight" style={{ marginBottom: 18 }} open={doc.status === "draft" || isAdmin}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Task{task.min_words ? ` · min ${task.min_words} words` : ""}</summary>
      {task.instructions && <div className="prose" style={{ marginTop: 10 }} dangerouslySetInnerHTML={{ __html: task.instructions }} />}
      <div style={{ marginTop: 10 }}><TaskImages paths={task.images ?? []} large /></div>
    </details>
  ) : null;

  // ---------------- teacher view ----------------
  if (isAdmin) {
    return (
      <div>
        {header}
        {instructions}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: 24, alignItems: "start" }} className="review-grid">
          <div>
            <div className="legend" style={{ marginBottom: 10 }}>
              <span><i style={{ background: HL.yellow }} />Yellow — word choice / style</span>
              <span><i style={{ background: HL.red }} />Red — grammar / spelling errors</span>
              <span><i style={{ background: HL.green }} />Green — well done</span>
              <span className="muted">Select text, then click a mark in the toolbar{keys.strike && <> or press <kbd>{showCombo(keys.strike)}</kbd> to strike it out</>}. <Link to="/profile">Shortcuts</Link></span>
            </div>
            <CollabEditor docId={doc.id} me={me} editable highlight keys={keys} onReady={onEditorReady} onWords={setWords} />
          </div>
          <aside className="card" style={{ position: "sticky", top: 20 }}>
            <h3 style={{ marginBottom: 14 }}>{ge ? "Mark" : "Band score"}</h3>
            <div className="stack">
              {canSwitch && (
                <div className="tabs" role="group" aria-label="How to mark this work">
                  {([["ielts", "IELTS band"], ["ge", "Mark 1–5"]] as const).map(([v, t]) => (
                    <button key={v} className={scale === v ? "on" : ""} aria-pressed={scale === v}
                      onClick={() => { if (v === scale) return; setScale(v); setReview({ ...review, band: null, task_response: null, coherence: null, lexical: null, grammar: null }); }}>{t}</button>
                  ))}
                </div>
              )}
              {ge && GE_CRITERIA.map(([k, label]) => (
                <div className="mark-row" key={k} role="group" aria-label={label}>
                  <span>{label}</span>
                  <div>{MARKS.map((m) => (
                    <button key={m} type="button" aria-pressed={Number(review[k]) === m} title={MARK_WORDS[m]} className={review[k] != null && Number(review[k]) === m ? "on" : ""}
                      onClick={() => setReview({ ...review, band: null, [k]: Number(review[k]) === m ? null : m })}>{m}</button>
                  ))}</div>
                </div>
              ))}
              {ge && (
                <div className="overall-box">
                  <span>Overall mark</span>
                  <b>{mark != null ? `${mark} / 5` : "—"}</b>
                  <small>{mark != null ? `${MARK_WORDS[mark]}. The average of the 4 criteria, half goes up.` : "Set all 4 criteria — the mark is their average."}</small>
                </div>
              )}
              {!ge && IELTS_CRITERIA.map(([k, label]) => (
                <label className="f" key={k}><span style={{ fontSize: 10 }}>{label}</span>
                  <select className="input" value={(review[k] as number) ?? ""} onChange={(e) => setReview(withOverall({ ...review, [k]: e.target.value ? +e.target.value : null }))}>
                    <option value="">—</option>{BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
                  </select></label>
              ))}
              {!ge && (() => {
                const vals = IELTS_CRITERIA.map(([k]) => review[k] as number | null | undefined);
                const all = vals.every((v) => v != null);
                const avg = all ? (vals as number[]).reduce((a, b) => a + b, 0) / 4 : null;
                return (
                  <div className="overall-box">
                    <span>Overall band</span>
                    <b>{review.band != null && all ? Number(review.band).toFixed(1) : "—"}</b>
                    <small>{all ? `Average of the 4 criteria: ${avg!.toFixed(2)} → rounded to the nearest half band (.25 → .5, .75 → next band)` : "Set all 4 criteria — the overall band is their average."}</small>
                  </div>
                );
              })()}
              <label className="f">Comment for the student
                <textarea className="input" style={{ minHeight: 140 }} value={review.feedback ?? ""} onChange={(e) => setReview({ ...review, feedback: e.target.value })} /></label>
              <button className="btn quiet sm" onClick={() => saveReview(false)}>Save draft</button>
              <button className="btn fill" onClick={() => saveReview(true)}>{review.published ? "Update published check" : "Publish check"}</button>
              <p className="muted small">{review.published ? `Published ${fmtDate(review.published_at ?? null)}. The student sees the highlights, ${ge ? "mark" : "band"} and comment.` : "Nothing is visible to the student until you publish."}</p>
            </div>
          </aside>
        </div>
        <style>{`@media (max-width:1000px){.review-grid{grid-template-columns:1fr!important}}`}</style>
      </div>
    );
  }

  // ---------------- student view ----------------
  if (doc.status === "draft") {
    return (
      <div>
        {header}
        {task && (task.instructions || task.images?.length) ? (
          <div className="write-split">
            <aside className={`write-task card plain tight ${taskOpen ? "open" : ""}`}>
              <div className="row between" style={{ marginBottom: 8 }}>
                <b>Task{task.min_words ? ` · min ${task.min_words} words` : ""}</b>
                <button className="icon-btn write-task-x" title="Hide task" onClick={() => setTaskOpen(false)}>{Icon.x}</button>
              </div>
              {task.instructions && <div className="prose" dangerouslySetInnerHTML={{ __html: task.instructions }} />}
              <div style={{ marginTop: 10 }}><TaskImages paths={task.images ?? []} large /></div>
              <p className="muted small" style={{ marginTop: 8 }}>Tap the picture to enlarge.</p>
            </aside>
            <div className="write-main">
              <CollabEditor docId={doc.id} me={me} editable onReady={onEditorReady} onWords={setWords} />
            </div>
            <button className="btn fill task-fab" onClick={() => setTaskOpen((v) => !v)}>{taskOpen ? "Hide task" : "📄 Show task"}</button>
          </div>
        ) : <CollabEditor docId={doc.id} me={me} editable onReady={onEditorReady} onWords={setWords} />}
        {!isAdmin && doc.status === "draft" && (
          <div className="sticky-actions">
            <span className="small" style={{ marginRight: "auto", alignSelf: "center" }}>
              <b><Odometer value={words} digits={0} /></b> words{task?.min_words ? <span className="muted"> · minimum {task.min_words}{words >= task.min_words ? " ✓" : ""}</span> : null}
            </span>
            <button className="btn fill sm" onClick={submit}>{Icon.check} Submit for checking</button>
          </div>
        )}
        <p className="muted small" style={{ marginTop: 10, textAlign: "center" }}>Saved automatically. Your teacher can see your writing live. Paste or drop a picture (a chart, a table) — or use 🖼 Picture.</p>
        {isNotebook && <div style={{ textAlign: "center", marginTop: 6 }}><button className="btn quiet sm" onClick={() => newNotebook(false)}>{Icon.plus} New notebook</button></div>}
      </div>
    );
  }
  if (doc.status === "submitted" || !review.published) {
    return (
      <div>
        {header}
        {instructions}
        <div className="note" style={{ marginBottom: 18 }}>Submitted. Your teacher will check it — your result and corrections will appear here.</div>
        <div className="paper"><div className="static prose" dangerouslySetInnerHTML={{ __html: doc.submitted_html || doc.content_html }} /></div>
      </div>
    );
  }
  return (
    <div>
      {header}
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="row" style={{ gap: 22, alignItems: "flex-start" }}>
          {mark != null
            ? <div style={{ textAlign: "center" }}><div className="band">{mark}</div><div className="muted small" style={{ marginTop: 6 }}>out of 5</div></div>
            : <div className="band">{review.band != null ? Number(review.band).toFixed(1) : "—"}</div>}
          <div className="stack" style={{ flex: 1, gap: 10 }}>
            {mark != null && <b>{MARK_WORDS[mark]}</b>}
            <div className="row" style={{ gap: 8 }}>
              {(mark != null ? GE_CRITERIA : IELTS_CRITERIA).filter(([k]) => review[k] != null).map(([k, label]) => <span key={k} className="pill ghost">{label}: {mark != null ? Number(review[k]) : Number(review[k]).toFixed(1)}</span>)}
            </div>
            {review.feedback && <div className="prose" style={{ whiteSpace: "pre-wrap" }}>{review.feedback}</div>}
          </div>
        </div>
      </div>
      {instructions}
      <div className="legend" style={{ marginBottom: 10 }}>
        <span><i style={{ background: HL.yellow }} />Word choice / style</span>
        <span><i style={{ background: HL.red }} />Errors to fix</span>
        <span><i style={{ background: HL.green }} />Well done</span>
      </div>
      <div className="paper"><div className="static prose" dangerouslySetInnerHTML={{ __html: review.reviewed_html || doc.content_html }} /></div>
      <div className="row" style={{ justifyContent: "center", marginTop: 18 }}>
        <button className="btn fill" onClick={() => newNotebook(true)}>{Icon.pen} Rewrite with corrections</button>
        <button className="btn quiet" onClick={() => newNotebook(false)}>{Icon.plus} New notebook</button>
      </div>
      <p className="muted small" style={{ textAlign: "center", marginTop: 8 }}>The rewrite opens as a new notebook — this checked work stays as it is.</p>
    </div>
  );
}
