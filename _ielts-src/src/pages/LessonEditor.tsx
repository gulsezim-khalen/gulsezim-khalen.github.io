import { base, spaceOf, useEntitySpace } from "../lib/space";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useUnsavedGuard } from "../lib/unsaved";
import { supabase } from "../lib/supabase";
import { COURSES, courseTitle } from "../lib/courses";
import { SECTIONS, type Lesson, type LessonLink, type Material, type Profile, type Task, type TaskKind } from "../lib/types";
import RichEditor from "../components/RichEditor";
import MaterialPicker from "../components/MaterialPicker";
import { TaskImagesEditor } from "../components/TaskImages";
import VocabEditor from "../components/VocabEditor";
import { QuizEditor } from "../components/Quiz";
import FileViewer from "../components/FileViewer";
import { Avatar, FileIcon, Icon, Spinner, useToast, HoldButton } from "../components/ui";

type DraftTask = Omit<Task, "id" | "lesson_id"> & { id?: string; key: string };
type DraftLink = Omit<LessonLink, "id" | "lesson_id"> & { id?: string; key: string };
const key = () => Math.random().toString(36).slice(2);

const KIND_LABEL: Record<TaskKind, string> = {
  writing: "Writing in live editor",
  questions: "Questions to answer",
  check: "Mark as done (watch / read / practise)",
  vocab: "Vocabulary test (pass with 80%)",
  quiz: "Exercise — checked automatically",
  score: "Full test score (Reading / Listening → band)",
};

export default function LessonEditor() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  useEntitySpace(lesson ? spaceOf(lesson.course) : null);
  const [links, setLinks] = useState<DraftLink[]>([]);
  const [tasks, setTasks] = useState<DraftTask[]>([]);
  const [mats, setMats] = useState<Material[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [access, setAccess] = useState<Set<string>>(new Set());
  const [grantMats, setGrantMats] = useState(true);
  const [removedTasks, setRemovedTasks] = useState<string[]>([]);
  const [removedLinks, setRemovedLinks] = useState<string[]>([]);
  const [picker, setPicker] = useState(false);
  const [view, setView] = useState<Material | null>(null);
  const [saving, setSaving] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [vocabCount, setVocabCount] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  useUnsavedGuard(dirty);

  useEffect(() => {
    (async () => {
      const [l, ln, t, lm, st, la] = await Promise.all([
        supabase.from("lessons").select("*").eq("id", id).single(),
        supabase.from("lesson_links").select("*").eq("lesson_id", id).order("position"),
        supabase.from("tasks").select("*").eq("lesson_id", id).order("position"),
        supabase.from("lesson_materials").select("position, materials(*)").eq("lesson_id", id).order("position"),
        supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null).order("full_name"),
        supabase.from("lesson_access").select("student_id").eq("lesson_id", id),
      ]);
      const { data: ss } = await supabase.from("class_sessions").select("id,starts_at,student_id").eq("lesson_id", id).order("starts_at");
      setSessions(ss ?? []);
      if (l.error) { toast("Lesson not found"); nav("/lessons"); return; }
      setLesson(l.data as Lesson);
      setLinks((ln.data ?? []).map((x: any) => ({ ...x, key: key() })));
      setTasks((t.data ?? []).map((x: any) => ({ ...x, key: key() })));
      setMats((lm.data ?? []).map((x: any) => x.materials).filter(Boolean));
      setStudents((st.data ?? []) as Profile[]);
      setAccess(new Set((la.data ?? []).map((x: any) => x.student_id)));
    })();
  }, [id, reloadKey]);

  const upd = <K extends keyof Lesson>(k: K, v: Lesson[K]) => { setLesson((l) => l && { ...l, [k]: v }); setDirty(true); };
  const updTask = (k: string, patch: Partial<DraftTask>) => { setTasks((ts) => ts.map((t) => (t.key === k ? { ...t, ...patch } : t))); setDirty(true); };
  const move = <T,>(arr: T[], i: number, d: number) => { const a = [...arr]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; };

  async function save() {
    if (!lesson) return;
    setSaving(true);
    try {
      const { error: e1 } = await supabase.from("lessons").update({
        course: lesson.course ?? "ielts", section: lesson.section, title: lesson.title, topic: lesson.topic, summary: lesson.summary,
        body: lesson.body, class_date: lesson.class_date, meet_url: lesson.meet_url ?? "", duration_min: lesson.duration_min || 60, updated_at: new Date().toISOString(),
      }).eq("id", lesson.id);
      if (e1) throw e1;
      if (removedTasks.length) await supabase.from("tasks").delete().in("id", removedTasks);
      if (removedLinks.length) await supabase.from("lesson_links").delete().in("id", removedLinks);
      for (const [i, t] of tasks.entries()) {
        const row = { lesson_id: lesson.id, kind: t.kind, title: t.title, instructions: t.instructions,
          questions: t.questions.filter((q) => q.trim()), min_words: t.min_words, position: i, images: t.images ?? [], quiz: t.quiz ?? [], skill: t.kind === "score" ? (t.skill ?? "reading") : null };
        const r = t.id ? await supabase.from("tasks").update(row).eq("id", t.id) : await supabase.from("tasks").insert(row).select().single();
        if (r.error) throw r.error;
        if (!t.id && r.data) t.id = (r.data as Task).id;
      }
      for (const [i, l] of links.entries()) {
        if (!l.url.trim()) continue;
        const row = { lesson_id: lesson.id, title: l.title, url: l.url.trim(), position: i };
        const r = l.id ? await supabase.from("lesson_links").update(row).eq("id", l.id) : await supabase.from("lesson_links").insert(row).select().single();
        if (r.error) throw r.error;
        if (!l.id && r.data) l.id = (r.data as LessonLink).id;
      }
      await supabase.from("lesson_materials").delete().eq("lesson_id", lesson.id);
      if (mats.length) await supabase.from("lesson_materials").insert(mats.map((m, i) => ({ lesson_id: lesson.id, material_id: m.id, position: i })));
      // access
      await supabase.from("lesson_access").delete().eq("lesson_id", lesson.id).not("student_id", "in", `(${[...access].join(",") || "00000000-0000-0000-0000-000000000000"})`);
      if (access.size) {
        await supabase.from("lesson_access").upsert([...access].map((s) => ({ student_id: s, lesson_id: lesson.id })), { ignoreDuplicates: true });
        if (grantMats && mats.length)
          await supabase.from("material_access").upsert([...access].flatMap((s) => mats.map((m) => ({ student_id: s, material_id: m.id }))), { ignoreDuplicates: true });
      }
      setTasks([...tasks]); setLinks([...links]); setRemovedTasks([]); setRemovedLinks([]); setDirty(false);
      toast("Lesson saved");
    } catch (e: any) { toast(e.message ?? "Could not save"); }
    setSaving(false);
  }

  async function duplicate() {
    if (!lesson) return;
    const { data, error } = await supabase.from("lessons").insert({
      course: lesson.course ?? "ielts", section: lesson.section, title: `${lesson.title} (copy)`, topic: lesson.topic, meet_url: lesson.meet_url, duration_min: lesson.duration_min, summary: lesson.summary, body: lesson.body,
    }).select().single();
    if (error || !data) return toast(error?.message ?? "Error");
    if (tasks.length) await supabase.from("tasks").insert(tasks.map((t, i) => ({ lesson_id: data.id, kind: t.kind, title: t.title, instructions: t.instructions, questions: t.questions, min_words: t.min_words, position: i, images: t.images ?? [], quiz: t.quiz ?? [], skill: t.kind === "score" ? (t.skill ?? "reading") : null })));
    if (links.length) await supabase.from("lesson_links").insert(links.filter((l) => l.url).map((l, i) => ({ lesson_id: data.id, title: l.title, url: l.url, position: i })));
    if (mats.length) await supabase.from("lesson_materials").insert(mats.map((m, i) => ({ lesson_id: data.id, material_id: m.id, position: i })));
    toast("Copy created — set its date and students");
    nav(`/lessons/${data.id}/edit`);
  }

  async function remove() {
    if (!lesson) return;
    await supabase.from("lessons").delete().eq("id", lesson.id);
    nav(`${base(spaceOf(lesson?.course))}/lessons`);
  }

  if (!lesson) return <Spinner />;
  return (
    <div className="stack lg" style={{ maxWidth: 980 }}>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <div className="eyebrow">Lesson builder</div>
          <h1>{lesson.title || "Untitled"}</h1>
        </div>
        <div className="row">
          <HoldButton className="far-from-save" title="Hold to delete this lesson (students' answers too)" onConfirm={remove}>{Icon.trash} Hold to delete</HoldButton>
          <Link className="btn quiet sm" to={`/lessons/${lesson.id}`}>{Icon.eye} Preview as student</Link>
          <button className="btn quiet sm" onClick={duplicate}>{Icon.copy} Duplicate</button>
          {dirty && <button className="btn quiet sm" onClick={() => { if (window.confirm("Discard all unsaved changes to this lesson?")) { setDirty(false); setReloadKey((k) => k + 1); } }}>Reset changes</button>}
          <button className="btn fill" onClick={save} disabled={saving}>{saving ? "Saving…" : dirty ? "Save changes" : "Saved"}</button>
        </div>
      </div>

      {/* 1. basics */}
      <div className="card">
        <div className="step-label"><i>01</i><h3>About the lesson</h3></div>
        <div className="grid g2">
          <label className="f">Course
            <select className="input" value={lesson.course ?? "ielts"} onChange={(e) => upd("course", e.target.value)}>
              {COURSES.map((c) => <option key={c.id} value={c.id}>{courseTitle(c.id)}</option>)}
            </select></label>
          <label className="f">Section
            <select className="input" value={lesson.section} onChange={(e) => upd("section", e.target.value as Lesson["section"])}>
              {SECTIONS.map((s) => <option key={s}>{s}</option>)}
            </select></label>
          <label className="f">Title<input className="input" value={lesson.title} onChange={(e) => upd("title", e.target.value)} /></label>
          <label className="f">Topic<input className="input" placeholder="e.g. Hometown, Environment, Task 1 line graphs" value={lesson.topic ?? ""} onChange={(e) => upd("topic", e.target.value)} /></label>
        </div>
        <label className="f" style={{ marginTop: 16 }}>Short summary<span className="hint">One or two lines shown at the top of the lesson</span>
          <textarea className="input" style={{ minHeight: 60 }} value={lesson.summary ?? ""} onChange={(e) => upd("summary", e.target.value)} /></label>
      </div>

      {/* 2. before class */}
      <div className="card">
        <div className="step-label"><i>02</i><h3>{["Listening", "Reading"].includes(lesson.section) ? "Explanation & lifehacks" : "Before class — study notes"}</h3></div>
        <p className="muted small" style={{ marginBottom: 12 }}>{["Listening", "Reading"].includes(lesson.section)
          ? "Self-study lesson: explain the question type, strategies and lifehacks — students work through it on their own."
          : "What students read and learn at home before the lesson (flipped classroom)."}</p>
        <RichEditor value={lesson.body ?? ""} onChange={(v) => upd("body", v)} placeholder="Explain the topic, add vocabulary, model answers, tips…" />
      </div>

      {/* 3. materials & links */}
      <div className="card">
        <div className="step-label"><i>03</i><h3>Materials & links</h3><span className="spacer" />
          <button className="btn sm" onClick={() => setPicker(true)}>{Icon.folder} From library</button></div>
        <div className="list" style={{ marginBottom: 14 }}>
          {mats.length === 0 && <div className="muted small">No files attached.</div>}
          {mats.map((m, i) => (
            <div key={m.id}>
              <FileIcon kind={m.kind} />
              <span className="grow"><b>{m.name}</b></span>
              {m.after_class !== undefined && <select className="input sm" style={{ width: "auto" }} aria-label="When students see this file" value={m.after_class ? "after" : "now"} onChange={async (e) => {
                const after_class = e.target.value === "after";
                const { error } = await supabase.from("materials").update({ after_class }).eq("id", m.id);
                if (error) return toast(error.message);
                setMats(mats.map((x) => (x.id === m.id ? { ...x, after_class } : x))); toast(after_class ? "Students see it after the class" : "Students see it with the lesson");
              }}><option value="now">With the lesson</option><option value="after">After the class</option></select>}
              <button className="icon-btn" title="Preview" onClick={() => setView(m)}>{Icon.eye}</button>
              <button className="icon-btn" title="Move up" onClick={() => { setMats(move(mats, i, -1)); setDirty(true); }}>{Icon.up}</button>
              <button className="icon-btn" title="Move down" onClick={() => { setMats(move(mats, i, 1)); setDirty(true); }}>{Icon.down}</button>
              <button className="icon-btn danger" title="Remove" onClick={() => { setMats(mats.filter((x) => x.id !== m.id)); setDirty(true); }}>{Icon.x}</button>
            </div>
          ))}
        </div>
        <div className="stack" style={{ gap: 8 }}>
          {links.map((l, i) => (
            <div className="row" key={l.key}>
              <input className="input" style={{ flex: 1 }} placeholder="Title (e.g. Wordwall game)" value={l.title}
                onChange={(e) => { setLinks(links.map((x) => x.key === l.key ? { ...x, title: e.target.value } : x)); setDirty(true); }} />
              <input className="input" style={{ flex: 2 }} placeholder="https://…" value={l.url}
                onChange={(e) => { setLinks(links.map((x) => x.key === l.key ? { ...x, url: e.target.value } : x)); setDirty(true); }} />
              <button className="icon-btn" title="Move up" onClick={() => setLinks(move(links, i, -1))}>{Icon.up}</button>
              <button className="icon-btn danger" title="Remove" onClick={() => { if (l.id) setRemovedLinks([...removedLinks, l.id]); setLinks(links.filter((x) => x.key !== l.key)); setDirty(true); }}>{Icon.x}</button>
            </div>
          ))}
          <div><button className="btn quiet sm" onClick={() => setLinks([...links, { key: key(), title: "", url: "", position: links.length }])}>{Icon.link} Add link</button></div>
        </div>
      </div>

      {/* 4. vocabulary */}
      <div className="card">
        <div className="step-label"><i>04</i><h3>Vocabulary</h3><span className="spacer" />
          {vocabCount > 0 && !tasks.some((t) => t.kind === "vocab") && <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "vocab", title: "Learn the vocabulary", instructions: "<p>Learn the words below: listen to the pronunciation, use the flashcards, then pass the test (80%).</p>", questions: [], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.plus} Add vocabulary test to homework</button>}</div>
        <p className="muted small" style={{ marginBottom: 12 }}>Topic words students must learn before class. They see the word, transcription, UK/US pronunciation, translation and an example, and practise with flashcards and a test.</p>
        <VocabEditor lessonId={lesson.id} onCount={setVocabCount} />
      </div>

      {/* 5. homework */}
      <div className="card">
        <div className="step-label"><i>05</i><h3>Homework — due before class</h3></div>
        <div className="stack">
          {tasks.length === 0 && <div className="muted small">No tasks yet. Add one below.</div>}
          {tasks.map((t, i) => (
            <div className="task" key={t.key}>
              <div className="row" style={{ marginBottom: 12 }}>
                <span className="pill">Task {i + 1}</span>
                <select className="input" style={{ width: "auto" }} value={t.kind} onChange={(e) => updTask(t.key, { kind: e.target.value as TaskKind })}>
                  {(Object.keys(KIND_LABEL) as TaskKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </select>
                <span className="spacer" />
                <button className="icon-btn" title="Move up" onClick={() => { setTasks(move(tasks, i, -1)); setDirty(true); }}>{Icon.up}</button>
                <button className="icon-btn" title="Move down" onClick={() => { setTasks(move(tasks, i, 1)); setDirty(true); }}>{Icon.down}</button>
                <button className="icon-btn danger" title="Delete" onClick={() => { if (t.id) setRemovedTasks([...removedTasks, t.id]); setTasks(tasks.filter((x) => x.key !== t.key)); setDirty(true); }}>{Icon.trash}</button>
              </div>
              <div className="stack">
                <label className="f">Task title<input className="input" value={t.title} onChange={(e) => updTask(t.key, { title: e.target.value })} /></label>
                <div className="f" style={{ display: "flex", flexDirection: "column", gap: 6 }}><span className="f" style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>Instructions</span>
                  <RichEditor value={t.instructions ?? ""} onChange={(v) => updTask(t.key, { instructions: v })} placeholder="What exactly should the student do?" /></div>
                <TaskImagesEditor paths={t.images ?? []} onChange={(images) => updTask(t.key, { images })} />
                {t.kind === "writing" && (
                  <label className="f" style={{ maxWidth: 220 }}>Minimum words<input className="input" type="number" min={0} value={t.min_words ?? ""} onChange={(e) => updTask(t.key, { min_words: e.target.value ? +e.target.value : null })} /></label>
                )}
                {t.kind === "score" && (
                  <label className="f" style={{ maxWidth: 260 }}>Skill<select className="input" value={t.skill ?? "reading"} onChange={(e) => updTask(t.key, { skill: e.target.value as "reading" | "listening" })}>
                    <option value="reading">Reading</option><option value="listening">Listening</option></select>
                    <span className="hint">The student picks the Cambridge test, enters correct answers out of 40 and gets the band. Not done until a score is saved.</span></label>
                )}
                {t.kind === "quiz" && <QuizEditor quiz={t.quiz ?? []} onChange={(quiz) => updTask(t.key, { quiz })} />}
                {t.kind === "questions" && (
                  <div className="stack" style={{ gap: 8 }}>
                    {t.questions.map((q, qi) => (
                      <div className="row" key={qi}>
                        <span className="muted small" style={{ width: 22 }}>{qi + 1}.</span>
                        <input className="input" style={{ flex: 1 }} value={q} onChange={(e) => updTask(t.key, { questions: t.questions.map((x, j) => (j === qi ? e.target.value : x)) })} />
                        <button className="icon-btn danger" title="Remove" onClick={() => updTask(t.key, { questions: t.questions.filter((_, j) => j !== qi) })}>{Icon.x}</button>
                      </div>
                    ))}
                    <div><button className="btn quiet sm" onClick={() => updTask(t.key, { questions: [...t.questions, ""] })}>{Icon.plus} Add question</button></div>
                  </div>
                )}
              </div>
            </div>
          ))}
          <div className="row">
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "writing", title: "Writing Task 1", instructions: "<p>You should spend about 20 minutes on this task.</p><p>Summarise the information by selecting and reporting the main features, and make comparisons where relevant.</p>", questions: [], min_words: 150, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.pen} Task 1 (with picture)</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "writing", title: "Writing task", instructions: "", questions: [], min_words: 250, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.pen} Writing task 2 / essay</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "questions", title: "Answer the questions", instructions: "", questions: [""], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.plus} Questions</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "quiz", title: "Practice exercise", instructions: "", questions: [], min_words: null, position: tasks.length, images: [], quiz: [{ q: "", options: [], answer: "" }] }]); setDirty(true); }}>{Icon.check} Auto-checked exercise</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "vocab", title: "Learn the vocabulary", instructions: "<p>Learn the words: listen to the pronunciation, use the flashcards, then pass the test (80%).</p>", questions: [], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.check} Vocabulary test</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "check", title: "Watch / read before class", instructions: "", questions: [], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.check} Checklist item</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "score", skill: "reading", title: "Full Cambridge Reading test on Engnovate", instructions: "<p>Do one full Academic Reading test on Engnovate (60 minutes, 40 questions). Then choose which test you did and enter how many answers you got right — your IELTS band is worked out automatically.</p>", questions: [], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.check} Reading test score</button>
            <button className="btn sm" onClick={() => { setTasks([...tasks, { key: key(), kind: "score", skill: "listening", title: "Full Cambridge Listening test on Engnovate", instructions: "<p>Do one full Listening test on Engnovate (all 4 parts, play the audio only once). Then choose which test you did and enter how many answers you got right — your IELTS band is worked out automatically.</p>", questions: [], min_words: null, position: tasks.length, images: [], quiz: [] }]); setDirty(true); }}>{Icon.check} Listening test score</button>
          </div>
        </div>
      </div>

      {/* 5. access */}
      <div className="card">
        <div className="step-label"><i>06</i><h3>Who can see this lesson</h3><span className="spacer" /><Link className="btn quiet sm" to="/calendar">Calendar</Link></div>
        <p className="muted small" style={{ marginBottom: 12 }}>Class times are set per student in the Calendar. Opening the lesson here attaches it to the student's next “auto” class.
          {sessions.length > 0 && <> Scheduled: {sessions.map((x) => `${students.find((st) => st.id === x.student_id)?.full_name ?? "student"} — ${new Date(x.starts_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`).join(" · ")}</>}</p>
        {students.length === 0 ? <div className="muted small">No students yet — create them on the <Link to="/students">Students</Link> page.</div> : (
          <>
            <div className="grid g3" style={{ gap: 6 }}>
              {students.map((s) => (
                <label key={s.id} className={`check ${access.has(s.id) ? "on" : ""}`}>
                  <input type="checkbox" checked={access.has(s.id)} onChange={() => { const a = new Set(access); a.has(s.id) ? a.delete(s.id) : a.add(s.id); setAccess(a); setDirty(true); }} />
                  <Avatar p={s} /> <span>{s.full_name || s.username}</span>
                </label>
              ))}
            </div>
            <label className="check" style={{ marginTop: 10 }}>
              <input type="checkbox" checked={grantMats} onChange={(e) => setGrantMats(e.target.checked)} />
              <span className="small">Also open this lesson's attached files to these students</span>
            </label>
          </>
        )}
      </div>

      <div className={dirty ? "sticky-actions" : "row"} style={dirty ? undefined : { justifyContent: "flex-end" }}>
        {dirty && <span className="muted small" style={{ marginRight: "auto", alignSelf: "center" }}><b>Unsaved changes</b></span>}
        <button className={`btn fill ${saving ? "working" : ""}`} onClick={save} disabled={saving}>{saving ? "Saving…" : dirty ? "Save lesson" : "Saved"}</button>
      </div>

      {picker && <MaterialPicker course={lesson.course ?? "ielts"} selected={mats.map((m) => m.id)} onClose={() => setPicker(false)}
        onSave={async (ids) => {
          const { data } = await supabase.from("materials").select("*").in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
          const byId = new Map((data ?? []).map((m: any) => [m.id, m]));
          setMats(ids.map((i) => byId.get(i)).filter(Boolean) as Material[]); setDirty(true); setPicker(false);
        }} />}
      {view && <FileViewer m={view} onClose={() => setView(null)} />}
    </div>
  );
}
