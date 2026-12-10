import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Lesson, Profile, Task } from "../lib/types";
import { loadWork, lessonProgress, taskDone, type StudentWork } from "../lib/progress";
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
      const now = new Date().toISOString();
      const [st, ls, sub, up, recent] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
        supabase.from("lessons").select("id", { count: "exact", head: true }),
        supabase.from("writing_docs").select("id", { count: "exact", head: true }).eq("status", "submitted"),
        supabase.from("lessons").select("*").gte("class_date", now).order("class_date").limit(6),
        supabase.from("writing_docs").select("id,student_id,task_id,title,submitted_at, profiles(full_name,username,avatar_url)").eq("status", "submitted").order("submitted_at", { ascending: false }).limit(6),
      ]);
      setD({ students: st.count ?? 0, lessons: ls.count ?? 0, toCheck: sub.count ?? 0, upcoming: up.data ?? [], recent: recent.data ?? [] });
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
        <Link className="btn fill" to="/lessons">{Icon.plus} Build a lesson</Link>
      </div>
      <div className="grid g4" style={{ marginBottom: 30 }}>
        <Link to="/students" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.students}</b><span>Students</span></Link>
        <Link to="/lessons" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.lessons}</b><span>Lessons</span></Link>
        <Link to="/reviews" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{d.toCheck}</b><span>To check</span></Link>
        <div className="stat"><b>{d.upcoming.length}</b><span>Upcoming classes</span></div>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <h2>Upcoming classes</h2>
          {d.upcoming.length === 0 ? <Empty title="No classes scheduled">Set a class date in a lesson.</Empty> : (
            <div className="list">{d.upcoming.map((l: Lesson) => (
              <div key={l.id}>
                <SectionPill s={l.section} />
                <Link className="grow" to={`/lessons/${l.id}/edit`} style={{ textDecoration: "none", color: "inherit" }}><b>{l.title}</b><span className="muted small">{fmtDate(l.class_date)}</span></Link>
                <ClassBar lesson={l} compact />
              </div>
            ))}</div>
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
  const [teacher, setTeacher] = useState<Profile | null>(null);
  const [latest, setLatest] = useState<any>(null);
  useEffect(() => {
    if (!profile) return;
    (async () => {
      const [l, t, w, te, r] = await Promise.all([
        supabase.from("lessons").select("*").order("class_date", { ascending: true, nullsFirst: false }),
        supabase.from("tasks").select("*"),
        loadWork(profile.id),
        supabase.from("profiles").select("*").eq("role", "admin").limit(1).maybeSingle(),
        supabase.from("writing_reviews").select("band, published_at, doc_id").eq("published", true).order("published_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      setLessons((l.data ?? []) as Lesson[]); setTasks((t.data ?? []) as Task[]); setWork(w); setTeacher(te.data as Profile); setLatest(r.data);
    })();
  }, [profile]);
  if (!lessons || !work) return <Spinner />;
  const now = Date.now();
  const upcoming = lessons.filter((l) => !l.class_date || new Date(l.class_date).getTime() > now);
  const todo = upcoming.flatMap((l) => tasks.filter((t) => t.lesson_id === l.id && !taskDone(t, work)).map((t) => ({ t, l })));
  const notebook = work.docs.find((d) => !d.task_id);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">My week</div>
          <h1>{greeting()}, <em>{(profile?.full_name || profile?.username || "").split(" ")[0]}</em></h1>
          <p className="lede">Do your homework before each class — then we use class time to practise together.</p>
        </div>
        {notebook && <Link className="btn" to={`/writing/${notebook.id}`}>{Icon.pen} My notebook</Link>}
      </div>
      {upcoming[0]?.class_date && (
        <div className="lesson-hero" style={{ padding: "24px 28px" }}>
          <div className="eyebrow">Next class</div>
          <div className="row between" style={{ marginTop: 8 }}>
            <Link to={`/lessons/${upcoming[0].id}`} style={{ textDecoration: "none", color: "inherit" }}><h2 style={{ margin: 0 }}>{upcoming[0].title}</h2></Link>
            <SectionPill s={upcoming[0].section} />
          </div>
          <ClassBar lesson={upcoming[0]} />
        </div>
      )}
      <div className="grid g3" style={{ marginBottom: 30 }}>
        <div className="stat"><b>{todo.length}</b><span>Tasks to do</span></div>
        <div className="stat"><b>{upcoming.length}</b><span>Upcoming lessons</span></div>
        <Link to="/results" className="stat" style={{ textDecoration: "none", color: "inherit" }}><b>{latest?.band ? Number(latest.band).toFixed(1) : "—"}</b><span>Latest writing band</span></Link>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <h2>Before your next classes</h2>
          {todo.length === 0 ? <Empty title="All done ✓">No open homework right now.</Empty> : (
            <div className="list">{todo.map(({ t, l }) => (
              <Link key={t.id} to={`/lessons/${l.id}`}>
                <SectionPill s={l.section} />
                <span className="grow"><b>{t.title}</b><span className="muted small">{l.title}</span></span>
                <Deadline date={l.class_date} />
              </Link>
            ))}</div>
          )}
        </div>
        <div>
          <h2>Lessons</h2>
          {lessons.length === 0 ? <Empty title="No lessons yet">Your teacher will open lessons for you.</Empty> : (
            <div className="list">{[...upcoming, ...lessons.filter((l) => !upcoming.includes(l)).reverse()].slice(0, 8).map((l) => {
              const pr = lessonProgress(tasks.filter((t) => t.lesson_id === l.id), work);
              return (
                <Link key={l.id} to={`/lessons/${l.id}`}>
                  <SectionPill s={l.section} />
                  <span className="grow"><b>{l.title}</b><span className="muted small">{fmtDate(l.class_date)}</span></span>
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
