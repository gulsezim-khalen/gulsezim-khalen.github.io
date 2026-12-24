import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { ClassSession, Lesson, LessonAccess, PracticeResult, Profile, Task } from "../lib/types";
import { testForWeek } from "../lib/practice";
import { loadCourses } from "../lib/courses";
import { loadWork, lessonProgress, type StudentWork } from "../lib/progress";
import { currentWeek, loadSchedule, shortDate, weekRange, type Schedule } from "../lib/sessions";
import { Icon, SectionPill, Spinner, useToast } from "./ui";
import { camIcon } from "./ClassBar";
import ClassEditor from "./ClassEditor";

type Row =
  | { kind: "class"; week: number | null; date: string; s: ClassSession; lesson: Lesson | null }
  | { kind: "self"; week: number | null; date: string | null; a: LessonAccess; lesson: Lesson }
  | { kind: "practice"; week: number; date: string | null; skill: "reading" | "listening"; book: number; test: number; r?: PracticeResult; lesson: null };

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Week-by-week table of one student's course: classes, self-study, homework, recording, done. */
export default function ScheduleTable({ student, editable }: { student: Profile; editable: boolean }) {
  const toast = useToast();
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Map<string, Lesson>>(new Map());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ielts, setIelts] = useState(true);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [rec, setRec] = useState<Record<string, string>>({});
  const [practice, setPractice] = useState<PracticeResult[]>([]);
  const [edit, setEdit] = useState<{ session?: ClassSession | null; date?: Date } | null>(null);

  async function load() {
    const [mine, s, l, t, w] = await Promise.all([loadCourses(student.id), loadSchedule(student.id), supabase.from("lessons").select("*"), supabase.from("tasks").select("*"), loadWork(student.id)]);
    setIelts(mine.includes("ielts")); setSch(s);
    const { data: pr } = await supabase.from("practice_results").select("*").eq("student_id", student.id);
    setPractice((pr ?? []) as PracticeResult[]);
    setLessons(new Map((l.data ?? []).filter((x: any) => mine.includes(x.course)).map((x: any) => [x.id, x])));
    setTasks((t.data ?? []) as Task[]); setWork(w);
  }
  useEffect(() => { load(); }, [student.id]);
  if (!sch || !work) return <Spinner />;

  const inClass = new Set(sch.sessions.map((s) => s.lesson_id).filter(Boolean));
  const rows: Row[] = [
    ...sch.sessions.map((s): Row => ({ kind: "class", week: s.week, date: s.starts_at, s, lesson: s.lesson_id ? lessons.get(s.lesson_id) ?? null : null })),
    ...sch.access.filter((a) => !inClass.has(a.lesson_id) && lessons.has(a.lesson_id))
      .map((a): Row => ({ kind: "self", week: a.week, date: a.due_at, a, lesson: lessons.get(a.lesson_id)! })),
    ...(ielts && student.course_weeks && student.course_start ? Array.from({ length: student.course_weeks }, (_, i) => i + 1).flatMap((w) => {
      const ct = testForWeek(w);
      const end = weekRange(student.course_start!, w).end.toISOString();
      return (["reading", "listening"] as const).map((skill): Row => ({ kind: "practice", week: w, date: end, skill, book: ct.book, test: ct.test, lesson: null,
        r: practice.find((p) => p.book === ct.book && p.test === ct.test && p.skill === skill) }));
    }) : []),
  ].sort((x, y) => (x.week ?? 999) - (y.week ?? 999) || (x.date ? +new Date(x.date) : 9e15) - (y.date ? +new Date(y.date) : 9e15));

  const weeks = [...new Set(rows.map((r) => r.week))];
  const cw = currentWeek(student.course_start, student.course_weeks);
  // Done fills itself in: a lesson when all its homework is done, a practice test when its score is saved.
  // Only a class is ticked by hand, after it has taken place.
  const hwDone = (l: Lesson | null) => { if (!l) return false; const p = lessonProgress(tasks.filter((t) => t.lesson_id === l.id), work); return p.total > 0 && p.done === p.total; };
  const isDone = (r: Row) => r.kind === "class" ? r.s.completed : r.kind === "practice" ? !!r.r : (hwDone(r.lesson) || r.a.completed);
  const doneCount = rows.filter(isDone).length;

  async function toggle(r: Row, v: boolean) {
    if (r.kind === "practice") return;
    // show the tick straight away; the save catches up
    if (r.kind === "class") setSch((x) => x && { ...x, sessions: x.sessions.map((s) => s.id === r.s.id ? { ...s, completed: v } : s) });
    else setSch((x) => x && { ...x, access: x.access.map((a) => a.lesson_id === r.a.lesson_id ? { ...a, completed: v } : a) });
    const { error } = r.kind === "class"
      ? await supabase.from("class_sessions").update({ completed: v }).eq("id", r.s.id)
      : await supabase.from("lesson_access").update({ completed: v }).eq("student_id", r.a.student_id).eq("lesson_id", r.a.lesson_id);
    if (error) { toast(`Couldn't save the tick: ${error.message}`); load(); }
  }
  async function saveRec(s: ClassSession) {
    const v = (rec[s.id] ?? "").trim();
    if (v === (s.recording_url ?? "")) return;
    const { error } = await supabase.from("class_sessions").update({ recording_url: v }).eq("id", s.id);
    if (error) return toast(error.message);
    toast("Recording saved"); load();
  }

  const editor = edit && <ClassEditor student={student} session={edit.session} defaultDate={edit.date} lessons={[...lessons.values()]} onClose={() => setEdit(null)} onSaved={load} />;
  const addIn = (w: number | null) => {
    const base = w && student.course_start ? weekRange(student.course_start, w).start : new Date();
    const d = new Date(Math.max(+base, Date.now())); d.setHours(18, 0, 0, 0);
    setEdit({ session: null, date: d });
  };
  const weekCell = (w: number | null, range: { start: Date; end: Date } | null, span: number) => (
    <td rowSpan={span} className="wk"><b>{w ? `Week ${w}` : "Other"}</b>{range && <small>{shortDate(range.start)} – {shortDate(range.end)}</small>}
      {editable && <button className="btn sm quiet wk-add" onClick={() => addIn(w)}>{Icon.plus} Class</button>}</td>
  );

  if (!rows.length) return <div className="empty"><h3>Nothing scheduled yet</h3>{editable ? <><p>Build a course plan, or add single classes.</p><button className="btn fill sm" onClick={() => addIn(null)}>{Icon.plus} Add a class</button>{editor}</> : <p>Your teacher will set up your schedule.</p>}</div>;

  return (
    <div className="stack">
      <div className="row between">
        <div className="row"><span className="pill ok">{doneCount} / {rows.length} done</span>
          {student.course_weeks && <span className="muted small">Now in week {cw} of {student.course_weeks}</span>}</div>
        {editable && <div className="row"><span className="muted small">Done fills itself in when the homework or test score is in. Tick classes after they happen.</span>
          <button className="btn fill sm" onClick={() => addIn(cw || null)}>{Icon.plus} Add a class</button></div>}
      </div>
      {editor}
      <div className="table-wrap">
        <table className="sched">
          <thead><tr><th>Week</th><th>Date</th><th>Type</th><th>Lesson</th><th>Homework / score</th><th>Recording</th><th className="c">Done</th></tr></thead>
          <tbody>
            {weeks.map((w) => {
              const items = rows.filter((r) => r.week === w);
              const range = w && student.course_start ? weekRange(student.course_start, w) : null;
              return items.map((r, i) => {
                const l = r.lesson;
                const pr = l ? lessonProgress(tasks.filter((t) => t.lesson_id === l.id), work) : null;
                const done = isDone(r);
                if (r.kind === "practice") return (
                  <tr key={`p${r.week}${r.skill}`} className={`${done ? "done" : ""} ${w === cw ? "cur" : ""} ${i === 0 ? "first" : ""}`}>
                    {i === 0 && weekCell(w, range, items.length)}
                    <td className="nowrap"><span className="muted">due {shortDate(r.date!)}</span></td>
                    <td><span className="row" style={{ gap: 6 }}><SectionPill s={r.skill === "reading" ? "Reading" : "Listening"} /><span className="muted small">practice</span></span></td>
                    <td><Link to={editable ? `/practice/${r.week}?student=${student.id}` : `/practice/${r.week}`}>Cambridge {r.book} · Test {r.test}</Link></td>
                    <td className="nowrap">{r.r ? <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><span className="pill ok">{r.r.raw}/40</span><b>{Number(r.r.band).toFixed(1)}</b></span> : <span className="muted">—</span>}</td>
                    <td><span className="muted">—</span></td>
                    <td className="c"><span className={`done-dot static ${done ? "on" : ""}`} title={done ? "Score saved" : "No score yet"}>{Icon.check}</span></td>
                  </tr>
                );
                return (
                  <tr key={r.kind === "class" ? r.s.id : r.a.lesson_id} className={`${done ? "done" : ""} ${w === cw ? "cur" : ""} ${i === 0 ? "first" : ""}`}>
                    {i === 0 && weekCell(w, range, items.length)}
                    <td className="nowrap">{r.kind === "class" ? (editable
                      ? <button className="when-btn" title="Move, change or delete this class" onClick={() => setEdit({ session: r.s })}>{when(r.date)} <span className="when-edit">{Icon.edit}</span></button>
                      : when(r.date)) : r.date ? <span className="muted">due {shortDate(r.date)}</span> : "—"}</td>
                    <td>{r.kind === "class"
                      ? <span className="row" style={{ gap: 6 }}><SectionPill s={l?.section ?? r.s.section ?? "Writing"} /><span className="muted small">class</span></span>
                      : <span className="row" style={{ gap: 6 }}><SectionPill s={l!.section} /><span className="muted small">self-study</span></span>}</td>
                    <td>{l ? <Link to={editable ? `/lessons/${l.id}?student=${student.id}` : `/lessons/${l.id}`}>{l.title}</Link> : <span className="muted">{r.kind === "class" && r.s.auto_link ? "auto — not attached yet" : "—"}</span>}</td>
                    <td className="nowrap">{pr && pr.total > 0 ? <span className={`pill ${pr.done === pr.total ? "ok" : "ghost"}`}>{pr.done}/{pr.total}</span> : <span className="muted">—</span>}</td>
                    <td>{r.kind !== "class" ? <span className="muted">—</span> : editable ? (
                      <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                        <input className="input rec" placeholder="Paste recording link" value={rec[r.s.id] ?? r.s.recording_url ?? ""}
                          onChange={(e) => setRec({ ...rec, [r.s.id]: e.target.value })} onBlur={() => saveRec(r.s)}
                          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                        {r.s.recording_url && <a className="icon-btn" href={r.s.recording_url} target="_blank" rel="noreferrer" title="Open recording">{camIcon}</a>}
                      </div>
                    ) : r.s.recording_url ? <a className="btn sm quiet" href={r.s.recording_url} target="_blank" rel="noreferrer">{camIcon} Watch</a> : <span className="muted">—</span>}</td>
                    <td className="c">{r.kind === "class" && editable
                      ? <button className={`done-dot ${done ? "on" : ""}`} title={done ? "Class held — click to undo" : "Mark the class as held"} aria-pressed={done} onClick={() => toggle(r, !done)}>{Icon.check}</button>
                      : <span className={`done-dot static ${done ? "on" : ""}`} title={done ? (r.kind === "class" ? "Class held" : "All homework done") : (r.kind === "class" ? "Not held yet" : "Homework not finished yet")}>{Icon.check}</span>}</td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
