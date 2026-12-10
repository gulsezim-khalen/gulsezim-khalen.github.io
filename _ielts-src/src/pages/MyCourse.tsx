import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Lesson, Task } from "../lib/types";
import { loadWork, lessonProgress, type StudentWork } from "../lib/progress";
import { currentWeek, loadSchedule, shortDate, weekRange, type Schedule } from "../lib/sessions";
import ClassBar from "../components/ClassBar";
import ScheduleTable from "../components/ScheduleTable";
import { Deadline, Empty, SectionPill, Spinner } from "../components/ui";

export default function MyCourse() {
  const { profile } = useAuth();
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [week, setWeek] = useState(1);
  const [view, setView] = useState<"week" | "table">("week");

  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [s, l, t, w] = await Promise.all([loadSchedule(profile.id), supabase.from("lessons").select("*"), supabase.from("tasks").select("*"), loadWork(profile.id)]);
      setSch(s); setLessons((l.data ?? []) as Lesson[]); setTasks((t.data ?? []) as Task[]); setWork(w);
      setWeek(currentWeek(profile.course_start, profile.course_weeks));
    })();
  }, [profile?.id]);

  if (!sch || !work || !profile) return <Spinner />;
  const weeks = profile.course_weeks ?? 0;
  const toggle = (
    <div className="tabs"><button className={view === "week" ? "on" : ""} onClick={() => setView("week")}>Week</button>
      <button className={view === "table" ? "on" : ""} onClick={() => setView("table")}>Full schedule</button></div>
  );
  if (view === "table") return (
    <div><div className="page-head"><div><div className="eyebrow">Course</div><h1>My <em>schedule</em></h1>
      <p className="lede">All your weeks, lessons, class recordings and what's done.</p></div>{toggle}</div>
      <ScheduleTable student={profile} editable={false} /></div>
  );
  if (!weeks || !profile.course_start) return (
    <div><div className="page-head"><div><div className="eyebrow">Course</div><h1>My <em>course</em></h1></div></div>
      <Empty title="Your course plan isn't ready yet">Your teacher will set up your weeks soon. Meanwhile your lessons are in the sections on the left.</Empty></div>
  );
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const progress = (id: string) => lessonProgress(tasks.filter((t) => t.lesson_id === id), work);
  const cw = currentWeek(profile.course_start, weeks);
  const { start, end } = weekRange(profile.course_start, week);
  const classes = sch.sessions.filter((s) => s.week === week);
  const self = sch.access.filter((a) => a.week === week && ["Listening", "Reading"].includes(lessonMap.get(a.lesson_id)?.section ?? ""));

  const LessonRow = ({ l, due }: { l: Lesson; due: string | null }) => {
    const p = progress(l.id);
    const done = p.total > 0 && p.done === p.total;
    return (
      <Link to={`/lessons/${l.id}`} className="row" style={{ textDecoration: "none", color: "inherit", marginTop: 8 }}>
        <b style={{ flex: 1 }}>{l.title}</b>
        {p.total > 0 && <span className="small muted">{p.done}/{p.total} tasks</span>}
        <Deadline date={due} done={done} />
      </Link>
    );
  };

  return (
    <div style={{ maxWidth: 940 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Course · {weeks} weeks</div>
          <h1>Week <em>{week}</em></h1>
          <p className="lede">{shortDate(start)} – {shortDate(end)}. Classes alternate Writing and Speaking; Listening and Reading you study on your own with the explanations and tips in each lesson.</p>
        </div>
        {toggle}
      </div>
      <div className="week-strip">
        {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => (
          <button key={w} className={`${w === week ? "on" : ""} ${w === cw ? "cur" : ""} ${w < cw ? "past" : ""}`} onClick={() => setWeek(w)}>
            <small>Week</small>{w}
          </button>
        ))}
      </div>

      <h2 style={{ marginTop: 26 }}>Classes with your teacher</h2>
      {classes.length === 0 ? <Empty title="No classes this week" /> : (
        <div className="stack">
          {classes.map((s) => {
            const l = s.lesson_id ? lessonMap.get(s.lesson_id) : null;
            return (
              <div key={s.id} className="card plain">
                <div className="row between">
                  <div className="row"><SectionPill s={l?.section ?? s.section ?? "Writing"} /><b>{new Date(s.starts_at).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</b></div>
                </div>
                {l ? <LessonRow l={l} due={s.starts_at} /> : <p className="muted small" style={{ marginTop: 8 }}>Your teacher will add the lesson for this class.</p>}
                {s.note && <p className="muted small">{s.note}</p>}
                {s.recording_url && <a className="btn sm quiet" style={{ marginTop: 10 }} href={s.recording_url} target="_blank" rel="noreferrer">Watch class recording</a>}
                <ClassBar session={s} lesson={l} />
              </div>
            );
          })}
        </div>
      )}

      <h2 style={{ marginTop: 30 }}>Self-study</h2>
      {self.length === 0 ? <Empty title="No self-study this week" /> : (
        <div className="grid g2">
          {self.map((a) => { const l = lessonMap.get(a.lesson_id)!; return (
            <div key={a.lesson_id} className="card plain">
              <SectionPill s={l.section} />
              <LessonRow l={l} due={a.due_at} />
              {l.summary && <p className="muted small" style={{ marginTop: 6 }}>{l.summary}</p>}
            </div>
          ); })}
        </div>
      )}
    </div>
  );
}
