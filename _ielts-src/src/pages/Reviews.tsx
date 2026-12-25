import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { Profile, Task, TaskAnswer } from "../lib/types";
import { MARK_COLS, scoreText } from "../lib/marks";
import { CourseBadge, SpaceTabs } from "../components/CourseTabs";
import { coursesFor, inSpace, useStudentCourses, type SpaceFilter } from "../lib/space";
import { Avatar, Empty, Icon, Spinner, fmtDate, useToast } from "../components/ui";

export default function Reviews() {
  const toast = useToast();
  const sc = useStudentCourses();
  const [space, setSpace] = useState<SpaceFilter>("all");
  const [lc, setLc] = useState<Record<string, string>>({}); // lesson -> course
  const [allDocs, setDocs] = useState<any[] | null>(null);
  const [allChecked, setChecked] = useState<any[]>([]);
  const [answers, setAnswers] = useState<(TaskAnswer & { review?: { feedback: string; published: boolean } })[]>([]);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  const [tab, setTab] = useState<"writing" | "answers" | "done">("writing");
  const [fb, setFb] = useState<Record<string, string>>({});

  async function load() {
    const [d, c, a, p, t, r, ls] = await Promise.all([
      supabase.from("writing_docs").select("id,student_id,task_id,title,word_count,submitted_at").eq("status", "submitted").order("submitted_at"),
      supabase.from("writing_docs").select(`id,student_id,task_id,title,updated_at, writing_reviews(${MARK_COLS})`).eq("status", "reviewed").order("updated_at", { ascending: false }).limit(30),
      supabase.from("task_answers").select("*").not("submitted_at", "is", null).order("submitted_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("role", "student"),
      supabase.from("tasks").select("*"),
      supabase.from("answer_reviews").select("*"),
      supabase.from("lessons").select("id,course"),
    ]);
    setLc(Object.fromEntries((ls.data ?? []).map((x: any) => [x.id, x.course])));
    setDocs(d.data ?? []);
    setChecked(c.data ?? []);
    const rm = new Map((r.data ?? []).map((x: any) => [x.answer_id, x]));
    const tm: Record<string, Task> = {};
    (t.data ?? []).forEach((x: any) => (tm[x.id] = x));
    setTasks(tm);
    setAnswers((a.data ?? []).filter((x: any) => tm[x.task_id]?.kind === "questions").map((x: any) => ({ ...x, review: rm.get(x.id) })));
    const pm: Record<string, Profile> = {};
    (p.data ?? []).forEach((x: any) => (pm[x.id] = x));
    setPeople(pm);
  }
  useEffect(() => { load(); }, []);

  async function publishFeedback(a: TaskAnswer) {
    const { error } = await supabase.from("answer_reviews").upsert({ answer_id: a.id, feedback: fb[a.id] ?? "", published: true, updated_at: new Date().toISOString() });
    if (error) return toast(error.message);
    toast("Feedback sent"); load();
  }

  if (!allDocs) return <Spinner />;
  const courses = (x: { student_id: string; task_id?: string | null }) => coursesFor(sc[x.student_id], x.task_id ? lc[tasks[x.task_id]?.lesson_id ?? ""] : null);
  const docs = allDocs.filter((d) => inSpace(space, courses(d)));
  const checked = allChecked.filter((d) => inSpace(space, courses(d)));
  const pendingAnswers = answers.filter((a) => !a.review?.published && inSpace(space, courses(a)));
  const name = (id: string) => people[id]?.full_name || people[id]?.username || "Student";

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Checking</div>
          <h1>To <em>review</em></h1>
          <p className="lede">Submitted homework, oldest first. Students see your check only after you publish it.</p>
        </div>
      </div>
      <div style={{ marginBottom: 14 }}><SpaceTabs value={space} onChange={setSpace} /></div>
      <div className="tabs" style={{ marginBottom: 20 }}>
        <button className={tab === "writing" ? "on" : ""} onClick={() => setTab("writing")}>Writing ({docs.length})</button>
        <button className={tab === "answers" ? "on" : ""} onClick={() => setTab("answers")}>Answers ({pendingAnswers.length})</button>
        <button className={tab === "done" ? "on" : ""} onClick={() => setTab("done")}>Checked</button>
      </div>

      {tab === "writing" && (docs.length === 0 ? <Empty title="All caught up">No writing waiting for a check.</Empty> : (
        <div className="list">
          {docs.map((d) => (
            <Link key={d.id} to={`/writing/${d.id}`}>
              <Avatar p={people[d.student_id] ?? null} />
              <span className="grow"><b>{name(d.student_id)} — {d.task_id ? tasks[d.task_id]?.title ?? d.title : "Notebook"}</b>
                <span className="muted small"><CourseBadge courses={courses(d)} /> {d.word_count} words · submitted {fmtDate(d.submitted_at)}</span></span>
              <span className="btn sm">{Icon.pen} Check</span>
            </Link>
          ))}
        </div>
      ))}

      {tab === "answers" && (pendingAnswers.length === 0 ? <Empty title="No answers waiting" /> : (
        <div className="stack">
          {pendingAnswers.map((a) => {
            const t = tasks[a.task_id];
            return (
              <div className="card plain" key={a.id}>
                <div className="row" style={{ marginBottom: 12 }}>
                  <Avatar p={people[a.student_id] ?? null} />
                  <div><b>{name(a.student_id)}</b><div className="muted small">{t?.title} · {fmtDate(a.submitted_at)}</div></div>
                  <span style={{ marginLeft: "auto" }}><CourseBadge courses={courses(a)} /></span>
                </div>
                <div className="stack" style={{ gap: 10 }}>
                  {t?.questions.map((q, i) => (
                    <div key={i}><div className="small" style={{ fontWeight: 700 }}>{i + 1}. {q}</div><div className="prose" style={{ whiteSpace: "pre-wrap" }}>{a.answers[i] || <span className="muted">— no answer —</span>}</div></div>
                  ))}
                </div>
                <div className="row" style={{ marginTop: 14, alignItems: "flex-end" }}>
                  <textarea className="input" style={{ flex: 1, minHeight: 70 }} placeholder="Feedback for the student…" value={fb[a.id] ?? a.review?.feedback ?? ""} onChange={(e) => setFb({ ...fb, [a.id]: e.target.value })} />
                  <button className="btn fill sm" onClick={() => publishFeedback(a)}>Send</button>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {tab === "done" && (checked.length === 0 ? <Empty title="Nothing checked yet" /> : (
        <div className="list">
          {checked.map((d) => (
            <Link key={d.id} to={`/writing/${d.id}`}>
              <Avatar p={people[d.student_id] ?? null} />
              <span className="grow"><b>{name(d.student_id)} — {d.task_id ? tasks[d.task_id]?.title ?? d.title : "Notebook"}</b><span className="muted small"><CourseBadge courses={courses(d)} /> {fmtDate(d.updated_at)}</span></span>
              {scoreText(d.writing_reviews) && <span className="band sm">{scoreText(d.writing_reviews)}</span>}
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}
