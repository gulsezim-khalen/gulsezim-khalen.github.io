import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MARK_COLS, markOf, scoreText } from "../lib/marks";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import { CourseBadge } from "../components/CourseTabs";
import { coursesFor, spacesOf, useStudentCourses } from "../lib/space";
import LiveWriting from "../components/LiveWriting";
import { city, myTz, theirTime } from "../lib/tz";
import type { ClassSession, Lesson, Profile, Task } from "../lib/types";
import { loadWork, taskDone, type StudentWork } from "../lib/progress";
import { currentWeek, dueFor, loadSchedule, loadSessions, nextSession, sessionEnd, type Schedule } from "../lib/sessions";
import ClassBar from "../components/ClassBar";
import { RecentStrip } from "../components/Recent";
import { Avatar, Deadline, Empty, Icon, SectionPill, Spinner, fmtDate, Odometer } from "../components/ui";

export default function Dashboard() {
  const { isAdmin } = useAuth();
  return isAdmin ? <AdminDash /> : <StudentDash />;
}

function greeting() { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; }

function AdminDash() {
  const { profile } = useAuth();
  const [d, setD] = useState<any>(null);
  const sc = useStudentCourses();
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
        upcoming: upcoming.filter((s) => new Date(s.starts_at).getTime() < new Date(new Date().setHours(24, 0, 0, 0)).getTime() + 864e5), week: upcoming.filter((s) => new Date(s.starts_at).getTime() < Date.now() + 7 * 864e5).length,
        recent: recent.data ?? [],
        people: new Map((people.data ?? []).map((p: any) => [p.id, p])),
        lessonMap: new Map((lessons.data ?? []).map((l: any) => [l.id, l])),
      });
    })();
  }, []);
  if (!d) return <Spinner />;
  const nIn = (s: "ielts" | "ge") => [...d.people.keys()].filter((id: any) => spacesOf(sc[id]).includes(s)).length;
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Teacher's studio</div>
          <h1>{greeting()}, <em>{(profile?.full_name || "Julie").split(" ")[0]}</em></h1>
          <p className="lede">Here's what's happening with your students.</p>
        </div>
        <div className="row">
          <Link className="btn" to="/calendar">{Icon.clock} Schedule</Link>
          <Link className="btn fill" to="/homework">{Icon.pen} Homework</Link>
        </div>
      </div>
      <LiveWriting />
      <RecentStrip uid={profile?.id} title="Recently opened" />
      <div className="grid g4" style={{ marginBottom: 30 }}>
        <Link to="/students" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b><Odometer value={nIn("ielts")} digits={0} /></b><span>IELTS students</span></Link>
        <Link to="/ge/students" className="stat ge" style={{ textDecoration: "none", color: "inherit" }}><b><Odometer value={nIn("ge")} digits={0} /></b><span>General English students</span></Link>
        <Link to="/reviews" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b><Odometer value={d.toCheck} digits={0} /></b><span>To check</span></Link>
        <Link to="/calendar" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b><Odometer value={d.week} digits={0} /></b><span>Classes in 7 days</span></Link>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <div className="row between" style={{ alignItems: "baseline" }}><h2>Today & tomorrow</h2><Link to="/calendar" className="small">Full schedule →</Link></div>
          {d.upcoming.length === 0 ? <Empty title="No classes today or tomorrow"><p>See the <Link to="/calendar">schedule</Link> for the rest of the week.</p></Empty> : (
            <div className="ag-day">{d.upcoming.map((s: ClassSession) => {
              const p: Profile | undefined = d.people.get(s.student_id);
              const l: Lesson | undefined = s.lesson_id ? d.lessonMap.get(s.lesson_id) : undefined;
              const sec = s.section ?? l?.section;
              const at = new Date(s.starts_at);
              const today = at.toDateString() === new Date().toDateString();
              return (
                <div key={s.id} className="ag-item cls">
                  <span className="ag-time">{at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                  <Link className="grow" to={p ? `/students/${p.id}` : "/calendar"} style={{ textDecoration: "none", color: "inherit" }}>
                    <b>{p?.full_name || p?.username} <CourseBadge courses={coursesFor(sc[s.student_id], l?.course)} /></b>
                    <span className="muted small">{today ? "Today" : "Tomorrow"} · {sec ? `${sec} class` : "Class"}{s.week ? ` · week ${s.week}` : ""}{theirTime(s.starts_at, p?.timezone) ? ` · ${theirTime(s.starts_at, p?.timezone)}` : ""}</span>
                  </Link>
                  {s.meet_url && <a className="icon-btn" href={s.meet_url} target="_blank" rel="noreferrer" title="Open Meet">{Icon.ext}</a>}
                </div>
              );
            })}</div>
          )}
        </div>
        <div>
          <div className="row between" style={{ alignItems: "baseline" }}><h2>Just submitted</h2>{d.toCheck > 0 && <Link to="/reviews" className="small">All {d.toCheck} →</Link>}</div>
          {d.recent.length === 0 ? <Empty title="Nothing new">Submitted writing will appear here.</Empty> : (
            <div className="list">{d.recent.map((w: any) => (
              <Link key={w.id} to={`/writing/${w.id}`}><Avatar p={w.profiles} /><span className="grow"><b>{w.profiles?.full_name || w.profiles?.username}</b><span className="muted small"><CourseBadge courses={sc[w.student_id] ?? []} /> {w.title} · {fmtDate(w.submitted_at)}</span></span><span className="pill warn">Check</span></Link>
            ))}</div>
          )}
        </div>
      </div>
    </div>
  );
}

function StudentDash() {
  const { profile, ielts } = useAuth();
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
        (profile.teacher_id || profile.preview_of)
          ? supabase.from("profiles").select("*").eq("id", (profile.teacher_id || profile.preview_of)!).maybeSingle()
          : supabase.from("profiles").select("*").eq("role", "admin").eq("is_owner", true).limit(1).maybeSingle(),
        supabase.from("writing_reviews").select(`${MARK_COLS}, published_at, doc_id`).eq("published", true).order("published_at", { ascending: false }).limit(1).maybeSingle(),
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
  // this week's homework, one row per lesson: overdue or due in the next 7 days
  const weekAhead = Date.now() + 7 * 86400000;
  const byLesson = new Map<string, { l: Lesson; left: number; d: string | null }>();
  todo.forEach(({ l, d }) => { const x = byLesson.get(l.id); x ? x.left++ : byLesson.set(l.id, { l, left: 1, d }); });
  const open = [...byLesson.values()];
  const soon = open.filter((x) => x.d && new Date(x.d).getTime() <= weekAhead).slice(0, 6);
  const later = open.length - soon.length;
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
          <Link className="btn" to="/my-writing">{Icon.pen} My notebooks</Link>
        </div>
      </div>
      <RecentStrip uid={profile.id} title="Continue where you left off" />
      {hasCourse && (
        <div className="card plain tight" style={{ marginBottom: 22 }}>
          <div className="row between small"><b>Course progress</b><span className="muted">Week {cw} / {profile.course_weeks}</span></div>
          <div className="progress" style={{ marginTop: 8 }}><i style={{ width: `${(cw / (profile.course_weeks ?? 1)) * 100}%` }} /></div>
        </div>
      )}
      {next && (
        <div className="lesson-hero" style={{ padding: "24px 28px" }}>
          <div className="eyebrow">Next class{next.week ? ` · week ${next.week}` : ""} · your time ({city(myTz())})</div>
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
        <div className="stat"><b><Odometer value={soon.length} digits={0} /></b><span>Lessons due this week</span></div>
        <Link to="/calendar" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{sch.sessions.filter((s) => sessionEnd(s) > Date.now()).length}</b><span>Upcoming classes</span></Link>
        {(ielts || scoreText(latest)) && <Link to="/results" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{latest?.band ? <Odometer value={Number(latest.band)} /> : scoreText(latest) || "—"}</b><span>{markOf(latest) != null ? "Latest writing mark" : "Latest writing band"}</span></Link>}
      </div>
      <div className="dash-cols">
        <div>
          <div className="row between" style={{ alignItems: "baseline" }}>
            <h2>Due this week</h2>
            {later > 0 && <Link to="/course" className="small">+{later} later · My course →</Link>}
          </div>
          {soon.length === 0 ? <Empty title="All done for this week ✓">{later ? "Next week's lessons are in My course." : "No open homework right now."}</Empty> : (
            <div className="list">{soon.map(({ l, left, d }) => (
              <Link key={l.id} to={`/lessons/${l.id}`}>
                <SectionPill s={l.section} />
                <span className="grow"><b>{l.title.replace(/^W\d+\.\s*/, "").replace(new RegExp(`^${l.section}:\\s*`), "")}</b><span className="muted small">{left} {left === 1 ? "task" : "tasks"} left</span></span>
                <Deadline date={d} />
              </Link>
            ))}</div>
          )}
        </div>
        <div className="stack" style={{ gap: 12 }}>
          {teacher && (
            <div className="card plain tight row">
              <Avatar p={teacher} /><div><div className="small muted">Your teacher</div><b>{teacher.full_name}</b></div>
            </div>
          )}
          <Link to="/course" className="card plain tight quick">{Icon.book}<span><b>My course</b><span className="muted small">Every lesson, week by week</span></span></Link>
          <Link to="/calendar" className="card plain tight quick">{Icon.clock}<span><b>My schedule</b><span className="muted small">Classes and due dates</span></span></Link>
        </div>
      </div>
    </div>
  );
}
