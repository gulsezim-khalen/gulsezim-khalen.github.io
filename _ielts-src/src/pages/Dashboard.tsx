import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { ClassSession, Lesson, Profile, Task } from "../lib/types";
import { loadWork, lessonProgress, taskDone, type StudentWork } from "../lib/progress";
import { currentWeek, dueFor, loadSchedule, loadSessions, nextSession, sessionEnd, type Schedule } from "../lib/sessions";
import ClassBar from "../components/ClassBar";
import { Avatar, Deadline, Empty, Icon, SectionPill, Spinner, fmtDate } from "../components/ui";

export default function Dashboard() {
  const { isAdmin } = useAuth();
  return isAdmin ? <AdminDash /> : <StudentDash />;
}

function greeting() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

function AdminDash() {
  const { profile } = useAuth();
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    (async () => {
      const [st, ls, sub, ses, recent, people, lessons] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").is("preview_of", null),
        supabase.from("lessons").select("id", { count: "exact", head: true }),
        supabase.from("writing_docs").select("id", { count: "exact", head: true }).eq("status", "submitted"),
        loadSessions(),
        supabase.from("writing_docs").select("id,student_id,task_id,title,submitted_at, profiles(full_name,username,avatar_url)").eq("status", "submitted").order("submitted_at", { ascending: false }).limit(6),
        supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null),
        supabase.from("lessons").select("*"),
      ]);
      const upcoming = ses.filter((s) => sessionEnd(s) > Date.now());
      setD({
        students: st.count ?? 0, lessons: ls.count ?? 0, toCheck: sub.count ?? 0,
        upcoming: upcoming.slice(0, 7), week: upcoming.filter((s) => new Date(s.starts_at).getTime() < Date.now() + 7 * 864e5).length,
        recent: recent.data ?? [],
        people: new Map((people.data ?? []).map((p: any) => [p.id, p])),
        lessonMap: new Map((lessons.data ?? []).map((l: any) => [l.id, l])),
      });
    })();
  }, []);
  if (!d) return <Spinner />;
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Teacher's studio</div>
          <h1>{greeting()}, <em>{(profile?.full_name || "Julie").split(" ")[0]}</em></h1>
          <p className="lede">Here's what's happening with your students.</p>
        </div>
        <div className="row">
          <Link className="btn" to="/calendar">{Icon.clock} Calendar</Link>
          <Link className="btn fill" to="/lessons">{Icon.plus} Build a lesson</Link>
        </div>
      </div>
      <div className="grid g4" style={{ marginBottom: 30 }}>
        <Link to="/students" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.students}</b><span>Students</span></Link>
        <Link to="/lessons" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.lessons}</b><span>Lessons</span></Link>
        <Link to="/reviews" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.toCheck}</b><span>To check</span></Link>
        <Link to="/calendar" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.week}</b><span>Classes in 7 days</span></Link>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <h2>Upcoming classes</h2>
          {d.upcoming.length === 0 ? <Empty title="No classes scheduled"><p>Set up a course plan on a student's page, or use the <Link to="/calendar">calendar</Link>.</p></Empty> : (
            <div className="list">{d.upcoming.map((s: ClassSession) => {
              const p: Profile | undefined = d.people.get(s.student_id);
              const l: Lesson | undefined = s.lesson_id ? d.lessonMap.get(s.lesson_id) : undefined;
              const sec = l?.section ?? s.section;
              return (
                <div key={s.id}>
                  <Avatar p={p ?? null} />
                  <Link className="grow" to={p ? `/students/${p.id}` : "/calendar"} style={{ textDecoration: "none", color: "inherit" }}>
                    <b>{p?.full_name || p?.username} · {fmtDate(s.starts_at)}</b>
                    <span className="muted small">{s.week ? `Week ${s.week} · ` : ""}{sec ?? "Class"}{l ? `: ${l.title}` : s.auto_link ? " — lesson not attached yet" : ""}</span>
                  </Link>
                  <ClassBar session={s} lesson={l} who={p?.full_name || p?.username || undefined} compact />
                </div>
              );
            })}</div>
          )}
        </div>
        <div>
          <h2>Just submitted</h2>
          {d.recent.length === 0 ? <Empty title="Nothing new">Submitted writing will appear here.</Empty> : (
            <div className="list">{d.recent.map((w: any) => (
              <Link key={w.id} to={`/writing/${w.id}`}><Avatar p={w.profiles} /><span className="grow"><b>{w.profiles?.full_name || w.profiles?.username}</b><span className="muted small">{w.title} · {fmtDate(w.submitted_at)}</span></span><span className="pill warn">Check</span></Link>
            ))}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function StudentDash() {
  const { profile } = useAuth();
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [sch, setSch] = useState<Schedule>({ sessions: [], access: [] });
  const [teacher, setTeacher] = useState<Profile | null>(null);
  const [latest, setLatest] = useState<any>(null);
  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [l, t, w, s, te, r] = await Promise.all([
        supabase.from("lessons").select("*").order("created_at", { ascending: false }),
        supabase.from("tasks").select("*"),
        loadWork(profile.id),
        loadSchedule(profile.id),
        supabase.from("profiles").select("*").eq("role", "admin").limit(1).maybeSingle(),
        supabase.from("writing_reviews").select("band, published_at, doc_id").eq("published", true).order("published_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      setLessons((l.data ?? []) as Lesson[]); setTasks((t.data ?? []) as Task[]); setWork(w); setSch(s);
      setTeacher(te.data as Profile); setLatest(r.data);
    })();
  }, [profile]);
  if (!lessons || !work || !profile) return <Spinner />;
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const next = nextSession(sch.sessions);
  const nextLesson = next?.lesson_id ? lessonMap.get(next.lesson_id) : null;
  const todo = lessons.flatMap((l) => tasks.filter((t) => t.lesson_id === l.id && !taskDone(t, work)).map((t) => ({ t, l, d: dueFor(l.id, sch) })))
    .sort((a, b) => (a.d ? new Date(a.d).getTime() : 9e15) - (b.d ? new Date(b.d).getTime() : 9e15));
  const notebook = work.docs.find((d: any) => !d.task_id && !d.mock_id);
  const hasCourse = !!profile.course_weeks && !!profile.course_start;
  const cw = currentWeek(profile.course_start, profile.course_weeks);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">{hasCourse ? `Week ${cw} of ${profile.course_weeks}` : "My week"}</div>
          <h1>{greeting()}, <em>{(profile.full_name || profile.username || "").split(" ")[0]}</em></h1>
          <p className="lede">Do your homework before each class — then we use class time to practise together.</p>
        </div>
        <div className="row">
          {hasCourse && <Link className="btn fill" to="/course">{Icon.book} This week</Link>}
          {notebook && <Link className="btn" to={`/writing/${notebook.id}`}>{Icon.pen} My notebook</Link>}
        </div>
      </div>
      {hasCourse && (
        <div className="card plain tight" style={{ marginBottom: 22 }}>
          <div className="row between small"><b>Course progress</b><span className="muted">Week {cw} / {profile.course_weeks}</span></div>
          <div className="progress" style={{ marginTop: 8 }}><i style={{ width: `${(cw / (profile.course_weeks ?? 1)) * 100}%` }} /></div>
        </div>
      )}
      {next && (
        <div className="lesson-hero" style={{ padding: "24px 28px" }}>
          <div className="eyebrow">Next class{next.week ? ` · week ${next.week}` : ""}</div>
          <div className="row between" style={{ marginTop: 8 }}>
            {nextLesson
              ? <Link to={`/lessons/${nextLesson.id}`} style={{ textDecoration: "none", color: "inherit" }}><h2 style={{ margin: 0 }}>{nextLesson.title}</h2></Link>
              : <h2 style={{ margin: 0 }}>{next.section ?? "Class"} with {teacher?.full_name?.split(" ")[0] ?? "your teacher"}</h2>}
            <SectionPill s={nextLesson?.section ?? next.section ?? "Writing"} />
          </div>
          {next.note && <p className="muted" style={{ marginTop: 6 }}>{next.note}</p>}
          <ClassBar session={next} lesson={nextLesson} />
        </div>
      )}
      <div className="grid g3" style={{ marginBottom: 30 }}>
        <div className="stat"><b>{todo.length}</b><span>Tasks to do</span></div>
        <Link to="/calendar" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{sch.sessions.filter((s) => sessionEnd(s) > Date.now()).length}</b><span>Upcoming classes</span></Link>
        <Link to="/results" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{latest?.band ? Number(latest.band).toFixed(1) : "—"}</b><span>Latest writing band</span></Link>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <h2>Homework to do</h2>
          {todo.length === 0 ? <Empty title="All done ✓">No open homework right now.</Empty> : (
            <div className="list">{todo.map(({ t, l, d }) => (
              <Link key={t.id} to={`/lessons/${l.id}`}>
                <SectionPill s={l.section} />
                <span className="grow"><b>{t.title}</b><span className="muted small">{l.title}</span></span>
                <Deadline date={d} />
              </Link>
            ))}</div>
          )}
        </div>
        <div>
          <h2>Lessons</h2>
          {lessons.length === 0 ? <Empty title="No lessons yet">Your teacher will open lessons for you.</Empty> : (
            <div className="list">{lessons.slice(0, 8).map((l) => {
              const pr = lessonProgress(tasks.filter((t) => t.lesson_id === l.id), work);
              const d = dueFor(l.id, sch);
              return (
                <Link key={l.id} to={`/lessons/${l.id}`}>
                  <SectionPill s={l.section} />
                  <span className="grow"><b>{l.title}</b><span className="muted small">{d ? `Due ${fmtDate(d)}` : "No date"}</span></span>
                  {pr.total > 0 && <span className="small muted">{pr.done}/{pr.total}</span>}
                </Link>
              );
            })}</div>
          )}
          {teacher && (
            <div className="card plain tight row" style={{ marginTop: 20 }}>
              <Avatar p={teacher} /><div><div className="small muted">Your teacher</div><b>{teacher.full_name}</b></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
