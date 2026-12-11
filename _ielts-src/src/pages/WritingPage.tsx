import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { Editor } from "@tiptap/react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import { dueFor, loadSchedule } from "../lib/sessions";
import { BANDS, type Lesson, type Profile, type Task, type WritingDoc, type WritingReview } from "../lib/types";
import CollabEditor from "../components/CollabEditor";
import { TaskImages } from "../components/TaskImages";
import type { SupabaseYProvider } from "../lib/yprovider";
import { HL } from "../components/RichEditor";
import { Avatar, Deadline, Icon, Spinner, fmtDate, useToast } from "../components/ui";

const CRITERIA: [keyof WritingReview, string][] = [
  ["task_response", "Task response / achievement"], ["coherence", "Coherence & cohesion"],
  ["lexical", "Lexical resource"], ["grammar", "Grammatical range & accuracy"],
];

export default function WritingPage() {
  const { id } = useParams<{ id: string }>();
  const { profile, isAdmin } = useAuth();
  const toast = useToast();
  const [doc, setDoc] = useState<WritingDoc | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [student, setStudent] = useState<Profile | null>(null);
  const [review, setReview] = useState<Partial<WritingReview>>({ feedback: "" });
  const [missing, setMissing] = useState(false);
  const [due, setDue] = useState<string | null>(null);
  const [words, setWords] = useState(0);
  const api = useRef<{ editor: Editor; provider: SupabaseYProvider } | null>(null);
  const [versions, setVersions] = useState<any[]>([]);

  async function load() {
    const { data: d } = await supabase.from("writing_docs").select("*").eq("id", id).maybeSingle();
    if (!d) { setMissing(true); return; }
    setDoc(d as WritingDoc);
    if (d.task_id) {
      const { data: t } = await supabase.from("tasks").select("*").eq("id", d.task_id).single();
      setTask(t as Task);
      if (t) {
        const { data: l } = await supabase.from("lessons").select("*").eq("id", t.lesson_id).single(); setLesson(l as Lesson);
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
    if (!d.task_id && !(d as any).mock_id) {
      const { data: v } = await supabase.from("writing_versions").select("*").eq("doc_id", d.id).order("created_at", { ascending: false });
      setVersions(v ?? []);
    }
    if (isAdmin) { const { data: s } = await supabase.from("profiles").select("*").eq("id", d.student_id).single(); setStudent(s as Profile); }
  }
  useEffect(() => { load(); }, [id, isAdmin]);

  if (missing) return <div className="empty"><h3>Document not found</h3><Link to="/">Back</Link></div>;
  if (!doc || !profile) return <Spinner />;
  const me = { name: profile.full_name || profile.username || "User", role: isAdmin ? "teacher" : "student" };

  const isNotebook = !doc.task_id && !(doc as any).mock_id;
  // the teacher's highlights are removed when the text is copied into a new page
  const plain = (html: string) => html.replace(/<mark[^>]*>/g, "").replace(/<\/mark>/g, "");

  /** Start a fresh notebook page; the current text (and its check) is kept under "Earlier versions". */
  async function newPage(copyText: boolean, from?: string) {
    let target = doc!.id;
    if (!isNotebook) {
      const { data: nb } = await supabase.from("writing_docs").select("id").eq("student_id", doc!.student_id).is("task_id", null).is("mock_id", null).limit(1).maybeSingle();
      if (!nb) return toast("No notebook found");
      target = nb.id;
    }
    if (api.current && doc!.status === "draft") await api.current.provider.save();
    const { error } = await supabase.rpc("notebook_new_page", { p_doc: target });
    if (error) return toast(error.message);
    if (copyText && from) sessionStorage.setItem(`seed:${target}`, plain(from));
    if (target === doc!.id) { setDoc(null); await load(); } else location.hash = `#/writing/${target}`;
    toast(copyText ? "New page with your text — rewrite it" : "New page started");
  }
  function onEditorReady(a: { editor: Editor; provider: SupabaseYProvider }) {
    api.current = a;
    const seed = sessionStorage.getItem(`seed:${doc!.id}`);
    if (seed) {
      sessionStorage.removeItem(`seed:${doc!.id}`);
      setTimeout(() => { if (!a.editor.getText().trim()) a.editor.commands.setContent(seed); }, 600);
    }
  }
  const earlier = versions.length > 0 && (
    <div className="versions">
      <h3>Earlier versions</h3>
      {versions.map((v) => (
        <details key={v.id}>
          <summary>{v.band != null ? <span className="band">{Number(v.band).toFixed(1)}</span> : <span className="pill ghost">Not checked</span>}
            <span>{v.checked_at ? `Checked ${fmtDate(v.checked_at)}` : `Saved ${fmtDate(v.created_at)}`}</span></summary>
          {v.feedback && <p className="prose" style={{ whiteSpace: "pre-wrap", marginTop: 10 }}>{v.feedback}</p>}
          <div className="paper" style={{ marginTop: 10 }}><div className="static prose" dangerouslySetInnerHTML={{ __html: v.html }} /></div>
        </details>
      ))}
    </div>
  );

  async function submit() {
    if (!api.current) return;
    if (task?.min_words && words < task.min_words && !confirm(`You have ${words} words — the minimum is ${task.min_words}. Submit anyway?`)) return;
    if (!confirm("Submit for checking? You won't be able to edit after this.")) return;
    const err = await api.current.provider.save({ status: "submitted" });
    if (err) return toast(err.message);
    toast("Submitted — your teacher will check it");
    load();
  }

  async function saveReview(publish: boolean) {
    if (!api.current) return;
    if (publish && !review.band) return toast("Choose an overall band first");
    await api.current.provider.save();
    const row = {
      doc_id: doc!.id, band: review.band ?? null, task_response: review.task_response ?? null, coherence: review.coherence ?? null,
      lexical: review.lexical ?? null, grammar: review.grammar ?? null, feedback: review.feedback ?? "",
      reviewed_html: api.current.editor.getHTML(), updated_at: new Date().toISOString(),
      ...(publish ? { published: true, published_at: new Date().toISOString() } : {}),
    };
    const { error } = await supabase.from("writing_reviews").upsert(row);
    if (error) return toast(error.message);
    if (publish) {
      await supabase.from("writing_docs").update({ status: "reviewed" }).eq("id", doc!.id);
      if (student) await supabase.from("profiles").update({ current_band: review.band }).eq("id", student.id);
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
        <h1 style={{ fontSize: 40 }}>{task?.title ?? doc.title}</h1>
        <div className="row" style={{ marginTop: 8 }}>
          {isAdmin && student && <span className="row" style={{ gap: 8 }}><Avatar p={student} /><b>{student.full_name || student.username}</b></span>}
          <span className={`pill ${doc.status === "reviewed" ? "ok" : doc.status === "submitted" ? "warn" : "ghost"}`}>
            {doc.status === "reviewed" ? "Checked" : doc.status === "submitted" ? `Submitted ${fmtDate(doc.submitted_at)}` : "Draft"}</span>
          {due && doc.status === "draft" && <Deadline date={due} />}
        </div>
      </div>
      <div className="row">
        {lesson && <Link className="btn quiet sm" to={`/lessons/${lesson.id}`}>{Icon.book} Lesson</Link>}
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
              <span className="muted">Select text, then click a colour in the toolbar.</span>
            </div>
            <CollabEditor docId={doc.id} me={me} editable highlight onReady={(a) => (api.current = a)} onWords={setWords} />
          </div>
          <aside className="card" style={{ position: "sticky", top: 20 }}>
            <h3 style={{ marginBottom: 14 }}>Band score</h3>
            <div className="stack">
              <label className="f">Overall band
                <select className="input" value={review.band ?? ""} onChange={(e) => setReview({ ...review, band: e.target.value ? +e.target.value : null })}>
                  <option value="">—</option>{BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
                </select></label>
              {CRITERIA.map(([k, label]) => (
                <label className="f" key={k}><span style={{ fontSize: 10 }}>{label}</span>
                  <select className="input" value={(review[k] as number) ?? ""} onChange={(e) => setReview({ ...review, [k]: e.target.value ? +e.target.value : null })}>
                    <option value="">—</option>{BANDS.map((b) => <option key={b} value={b}>{b.toFixed(1)}</option>)}
                  </select></label>
              ))}
              <label className="f">Comment for the student
                <textarea className="input" style={{ minHeight: 140 }} value={review.feedback ?? ""} onChange={(e) => setReview({ ...review, feedback: e.target.value })} /></label>
              <button className="btn quiet sm" onClick={() => saveReview(false)}>Save draft</button>
              <button className="btn fill" onClick={() => saveReview(true)}>{review.published ? "Update published check" : "Publish check"}</button>
              <p className="muted small">{review.published ? `Published ${fmtDate(review.published_at ?? null)}. The student sees the highlights, band and comment.` : "Nothing is visible to the student until you publish."}</p>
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
        {instructions}
        <CollabEditor docId={doc.id} me={me} editable onReady={onEditorReady} onWords={setWords} />
        <p className="muted small" style={{ marginTop: 10, textAlign: "center" }}>Saved automatically. Your teacher can see your writing live. Paste or drop a picture (a chart, a table) — or use 🖼 Picture.</p>
        {isNotebook && words > 0 && <div style={{ textAlign: "center", marginTop: 6 }}><button className="btn quiet sm" onClick={() => confirm("Start a new empty page? This text is kept under “Earlier versions”.") && newPage(false)}>{Icon.plus} New page</button></div>}
        {earlier}
      </div>
    );
  }
  if (doc.status === "submitted" || !review.published) {
    return (
      <div>
        {header}
        {instructions}
        <div className="note" style={{ marginBottom: 18 }}>Submitted. Your teacher will check it — the band score and corrections will appear here.</div>
        <div className="paper"><div className="static prose" dangerouslySetInnerHTML={{ __html: doc.submitted_html || doc.content_html }} /></div>
      </div>
    );
  }
  return (
    <div>
      {header}
      <div className="card" style={{ marginBottom: 22 }}>
        <div className="row" style={{ gap: 22, alignItems: "flex-start" }}>
          <div className="band">{review.band?.toFixed(1)}</div>
          <div className="stack" style={{ flex: 1, gap: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              {CRITERIA.filter(([k]) => review[k] != null).map(([k, label]) => <span key={k} className="pill ghost">{label}: {(review[k] as number).toFixed(1)}</span>)}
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
        <button className="btn fill" onClick={() => newPage(true, doc.content_html || review.reviewed_html || "")}>{Icon.pen} Rewrite with corrections</button>
        {isNotebook && <button className="btn quiet" onClick={() => newPage(false)}>{Icon.plus} New empty page</button>}
      </div>
      <p className="muted small" style={{ textAlign: "center", marginTop: 8 }}>{isNotebook ? "This checked version stays under “Earlier versions”." : "Your rewrite opens in your notebook — this checked task stays as it is."}</p>
      {earlier}
    </div>
  );
}
