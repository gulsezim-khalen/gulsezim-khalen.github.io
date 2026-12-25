import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Lesson, Material, PracticeResult, Profile, Task, VocabItem } from "../lib/types";
import { loadWork, lessonProgress, taskDone, type StudentWork } from "../lib/progress";
import { currentWeek, loadSchedule, shortDate, weekRange, type Schedule } from "../lib/sessions";
import { testForWeek } from "../lib/practice";
import { loadCourses, type CourseId } from "../lib/courses";
import ClassBar, { camIcon } from "../components/ClassBar";
import ScheduleTable from "../components/ScheduleTable";
import { PracticeItem } from "../components/Practice";
import Radar from "../components/Radar";
import FileViewer from "../components/FileViewer";
import { workload } from "../lib/workload";
import { Deadline, Empty, FileIcon, Icon, Spinner, sectionIcon, DoneCheck, Odometer } from "../components/ui";

const ORDER = ["Vocabulary", "Grammar", "Writing", "Speaking", "Reading", "Listening", "Practice"];

/** The student's course, week by week (also used by the teacher on a student's page). */
export default function MyCourse({ student: forStudent }: { student?: Profile }) {
  const { profile } = useAuth();
  const [mine, setMine] = useState<CourseId[]>([]);
  const ielts = mine.includes("ielts");
  const student = forStudent ?? profile;
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [practice, setPractice] = useState<PracticeResult[]>([]);
  const [skills, setSkills] = useState<{ writing: number | null; speaking: number | null; vocab: number | null; grammar: number | null }>({ writing: null, speaking: null, vocab: null, grammar: null });
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [view, setView] = useState<"weeks" | "table">("table");
  const [vocab, setVocab] = useState<Pick<VocabItem, "lesson_id" | "word" | "translation">[]>([]);
  const [lm, setLm] = useState<{ lesson_id: string; material_id: string; position: number }[]>([]);
  const [mats, setMats] = useState<Map<string, Material>>(new Map());
  const [file, setFile] = useState<Material | null>(null);

  async function load() {
    if (!student) return;
    const [s, l, t, w, p, rev, mock] = await Promise.all([
      loadSchedule(student.id), supabase.from("lessons").select("*"), supabase.from("tasks").select("*"), loadWork(student.id),
      supabase.from("practice_results").select("*").eq("student_id", student.id).order("created_at"),
      supabase.from("writing_reviews").select("band, published_at, writing_docs!inner(student_id)").eq("published", true).not("band", "is", null).eq("writing_docs.student_id", student.id).order("published_at"),
      supabase.from("mock_tests").select("speaking_band, created_at").eq("student_id", student.id).eq("published", true).order("created_at"),
    ]);
    const ts = (t.data ?? []) as Task[];
    const ids = [...new Set(s.access.map((a) => a.lesson_id))];
    if (ids.length) {
      const [v, m] = await Promise.all([
        supabase.from("vocab_items").select("lesson_id, word, translation, position").in("lesson_id", ids).order("position"),
        supabase.from("lesson_materials").select("lesson_id, material_id, position").in("lesson_id", ids).order("position"),
      ]);
      setVocab((v.data ?? []) as any); setLm((m.data ?? []) as any);
      const mids = [...new Set((m.data ?? []).map((x: any) => x.material_id))];
      if (mids.length) {
        const { data: md } = await supabase.from("materials").select("id,name,kind,storage_path,url,size,mime,folder,created_at,html").in("id", mids);
        setMats(new Map(((md ?? []) as Material[]).map((x) => [x.id, x])));
      }
    }
    setSch(s); setLessons((l.data ?? []) as Lesson[]); setTasks(ts); setWork(w); setPractice((p.data ?? []) as PracticeResult[]);
    const pct = (kind: string) => {
      const ids = new Set(ts.filter((x) => x.kind === kind).map((x) => x.id));
      const sc = w.answers.filter((a) => ids.has(a.task_id) && a.submitted_at).map((a) => Number(a.score ?? (a.answers?.[0] ?? 0)));
      return sc.length ? Math.round((sc.reduce((x, y) => x + y, 0) / sc.length / 100) * 9 * 2) / 2 : null;
    };
    const lastRev = (rev.data ?? []).at(-1) as any;
    const lastMock = (mock.data ?? []).filter((m: any) => m.speaking_band != null).at(-1) as any;
    setSkills({ writing: lastRev ? Number(lastRev.band) : null, speaking: lastMock ? Number(lastMock.speaking_band) : null, vocab: pct("vocab"), grammar: pct("quiz") });
    setMine(await loadCourses(student.id));
    const cw = currentWeek(student.course_start, student.course_weeks);
    setOpen((o) => (o.size ? o : new Set([cw])));
  }
  useEffect(() => { load(); }, [student?.id]);

  if (!sch || !work || !student) return <Spinner />;
  const weeks = student.course_weeks ?? 0;
  const staff = !!forStudent;
  if (!weeks || !student.course_start) return (
    <div><div className="page-head"><div><div className="eyebrow">Week by week</div><h1>My <em>course</em></h1></div></div>
      <Empty title="The course plan isn't ready yet">{staff ? "Set up the course plan first." : "Your teacher will set up your weeks soon."}</Empty></div>
  );

  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const cw = currentWeek(student.course_start, weeks);
  const lastBand = (skill: string) => { const r = practice.filter((x) => x.skill === skill).at(-1); return r ? Number(r.band) : null; };
  const progress = (id: string) => lessonProgress(tasks.filter((t) => t.lesson_id === id), work);

  const weekData = (w: number) => {
    const acc = sch.access.filter((a) => a.week === w && lessonMap.has(a.lesson_id))
      .sort((a, b) => (a.due_at ?? "").localeCompare(b.due_at ?? "") || ORDER.indexOf(lessonMap.get(a.lesson_id)!.section) - ORDER.indexOf(lessonMap.get(b.lesson_id)!.section));
    const classes = sch.sessions.filter((s) => s.week === w);
    const ct = testForWeek(w);
    const pr = (skill: string) => practice.find((p) => p.book === ct.book && p.test === ct.test && p.skill === skill);
    const lessonDone = (id: string) => { const p = progress(id); return p.total > 0 ? p.done === p.total : !!sch.access.find((a) => a.lesson_id === id)?.completed; };
    const total = acc.length + (ielts ? 2 : 0);
    const done = acc.filter((a) => lessonDone(a.lesson_id)).length + (ielts ? (pr("reading") ? 1 : 0) + (pr("listening") ? 1 : 0) : 0);
    const mats_ = [...new Set(lm.filter((x) => acc.some((a) => a.lesson_id === x.lesson_id)).map((x) => x.material_id))].filter((id) => mats.has(id));
    return { acc, classes, ct, pr, lessonDone, total, done, mats: mats_ };
  };
  const all = Array.from({ length: weeks }, (_, i) => weekData(i + 1)).reduce((s, d) => ({ t: s.t + d.total, d: s.d + d.done }), { t: 0, d: 0 });
  const title = (l: Lesson) => l.title.replace(/^W\d+\.\s*/, "").replace(new RegExp(`^${l.section}:\\s*`), "");

  return (
    <div>
      {!staff && (
        <div className="page-head">
          <div>
            <div className="eyebrow">Course · {weeks} weeks</div>
            <h1>My <em>course</em></h1>
            <div className="row" style={{ marginTop: 8 }}>
              <span className="muted">{all.d}/{all.t} done</span>
              <div className="progress" style={{ width: 220 }}><i style={{ width: `${(all.d / Math.max(1, all.t)) * 100}%` }} /></div>
              <span className="muted small">{Math.round((all.d / Math.max(1, all.t)) * 100)}%</span>
            </div>
          </div>
          <div className="tabs">
            <button className={view === "table" ? "on" : ""} onClick={() => setView("table")}>Table</button>
            <button className={view === "weeks" ? "on" : ""} onClick={() => setView("weeks")}>Weeks</button>
          </div>
        </div>
      )}
      {view === "table" && !staff ? <ScheduleTable student={student} editable={false} /> : (
        <div className="course-layout">
          <div>
            {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => {
              const d = weekData(w);
              const { start, end } = weekRange(student.course_start!, w);
              const isOpen = open.has(w);
              return (
                <div key={w} className={`week-acc ${w === cw ? "cur" : ""} ${isOpen ? "open" : ""} ${d.done === d.total ? "done" : ""}`}>
                  <button aria-expanded={isOpen} title={isOpen ? "Hide this week" : "Show everything for this week"} onClick={() => { const o = new Set(open); o.has(w) ? o.delete(w) : o.add(w); setOpen(o); }}>
                    <span className="week-num">{w}</span>
                    <div><h3>Week {w}</h3><span className="muted small">{shortDate(start)} – {shortDate(end)} · {d.done} of {d.total} done</span></div>
                    <span className="row" style={{ marginLeft: "auto", gap: 10, flexWrap: "nowrap" }}>
                      {w === cw && <span className="pill warn">This week</span>}
                      <div className="progress" style={{ width: 80 }}><i style={{ width: `${(d.done / d.total) * 100}%` }} /></div>
                      <span className="small" style={{ width: 34 }}>{d.done}/{d.total}</span>
                      <span className="acc-toggle">{isOpen ? "Hide" : "Show"} <i className="chev">⌄</i></span>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="week-body">
                      <div className="week-sum">
                        <span><b>{d.acc.length}</b> lessons</span>
                        <span><b>{d.acc.reduce((n, a) => n + vocab.filter((v) => v.lesson_id === a.lesson_id).length, 0)}</b> words</span>
                        {ielts && <span><b>2</b> practice tests</span>}
                        <span><b>{d.classes.length}</b> {d.classes.length === 1 ? "class" : "classes"}</span>
                        <span><b>{d.mats.length}</b> materials</span>
                      </div>

                      {d.classes.length > 0 && <div className="wk-label">Classes with your teacher</div>}
                      {d.classes.map((s) => {
                        const l = s.lesson_id ? lessonMap.get(s.lesson_id) : null;
                        return (
                          <div key={s.id} className={`course-item ${s.completed ? "done" : ""}`}>
                            <span className="ci-icon Class">{camIcon}</span>
                            <div className="grow"><b>Class{s.section ? ` · ${s.section}` : ""}</b>
                              <span className="muted small">{new Date(s.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{l ? ` · ${l.title}` : ""}</span></div>
                            {s.recording_url ? <a className="btn sm quiet" href={s.recording_url} target="_blank" rel="noreferrer">Recording</a> : <ClassBar session={s} lesson={l} compact />}
                          </div>
                        );
                      })}

                      {d.acc.length > 0 && <div className="wk-label">Lessons — do them before the class</div>}
                      {d.acc.map((a) => {
                        const l = lessonMap.get(a.lesson_id)!;
                        const p = progress(l.id);
                        const done = d.lessonDone(l.id);
                        const lt = tasks.filter((t) => t.lesson_id === l.id).sort((x, y) => x.position - y.position);
                        const words = vocab.filter((v) => v.lesson_id === l.id);
                        const lmats = lm.filter((x) => x.lesson_id === l.id).map((x) => mats.get(x.material_id)).filter(Boolean) as Material[];
                        return (
                          <div key={l.id} className={`lesson-card ${done ? "done" : ""}`}>
                            <div className="lc-head">
                              <span className={`ci-icon ${l.section}`}>{sectionIcon[l.section]}</span>
                              <div className="grow"><span className="eyebrow">{l.section}</span><b>{title(l)}</b>
                                {l.summary && <span className="muted small">{l.summary}</span>}</div>
                              {done ? <span className="pill ok"><DoneCheck />Done</span> : <Deadline date={a.due_at} />}
                            </div>
                            {words.length > 0 && (
                              <div className="lc-block">
                                <span className="lc-k">Vocabulary · {words.length}</span>
                                <div className="chips">
                                  {words.slice(0, 12).map((v) => <span key={v.word} className="chip" title={v.translation}>{v.word}</span>)}
                                  {words.length > 12 && <Link to={staff ? `/lessons/${l.id}?student=${student.id}` : `/lessons/${l.id}`} className="chip more">+{words.length - 12} more</Link>}
                                </div>
                              </div>
                            )}
                            {lmats.length > 0 && (
                              <div className="lc-block">
                                <span className="lc-k">Materials</span>
                                <div className="chips">{lmats.map((m) => <button key={m.id} className="mat-chip" onClick={() => setFile(m)}><FileIcon kind={m.kind} /> {m.name}</button>)}</div>
                              </div>
                            )}
                            {lt.length > 0 && (
                              <div className="lc-block">
                                <span className="lc-k">Homework · {p.done}/{p.total} <span className="workload" style={{ textTransform: "none", letterSpacing: 0 }}>{workload(lt)}</span></span>
                                <ul className="lc-tasks">{lt.map((t) => <li key={t.id} className={taskDone(t, work) ? "ok" : ""}><i>{taskDone(t, work) ? Icon.check : null}</i>{t.title}{t.kind === "writing" && t.min_words ? <span className="muted small"> · {t.min_words}+ words</span> : null}</li>)}</ul>
                              </div>
                            )}
                            <Link to={staff ? `/lessons/${l.id}?student=${student.id}` : `/lessons/${l.id}`} className="btn sm">{staff ? "See the student's work" : done ? "Review the lesson" : "Open the lesson"} →</Link>
                          </div>
                        );
                      })}

                      {ielts && <div className="wk-label">Cambridge practice — do it on your own</div>}
                      {ielts && (["reading", "listening"] as const).map((sk) => (
                        <PracticeItem key={sk} studentId={student.id} week={w} skill={sk} book={d.ct.book} test={d.ct.test} result={d.pr(sk)} readOnly={staff} onSaved={load} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <aside className="stack">
            {ielts && <div className="card" style={{ textAlign: "center" }}>
              <h3 style={{ marginBottom: 4 }}>Progress</h3>
              <p className="muted small">Latest band in each skill</p>
              <Radar values={[
                { label: "Listening", value: lastBand("listening") }, { label: "Reading", value: lastBand("reading") },
                { label: "Writing", value: skills.writing }, { label: "Speaking", value: skills.speaking },
                { label: "Grammar", value: skills.grammar }, { label: "Vocabulary", value: skills.vocab },
              ]} />
              <p className="muted small">Grammar and Vocabulary: test results on a 0–9 scale.</p>
            </div>}
            <div className="grid g2" style={{ gap: 10 }}>
              <div className="stat"><b>{cw}</b><span>Week now</span></div>
              {ielts && <div className="stat"><b><Odometer value={practice.length} digits={0} /></b><span>Practice tests</span></div>}
            </div>
          </aside>
        </div>
      )}
      {file && <FileViewer m={file} onClose={() => setFile(null)} />}
    </div>
  );
}
