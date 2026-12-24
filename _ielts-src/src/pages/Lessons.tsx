import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import { SECTIONS, type Lesson, type Task, type Section } from "../lib/types";
import { Deadline, Empty, Icon, SectionPill, Spinner, fmtDate, useToast } from "../components/ui";
import { loadWork, lessonProgress, type StudentWork } from "../lib/progress";
import { dueFor, loadSchedule, weekOf, type Schedule } from "../lib/sessions";
import { fuzzyMatch } from "../lib/fuzzy";
import { workload } from "../lib/workload";
import { courseTitle, type CourseId } from "../lib/courses";
import { lastLevel, type Space } from "../lib/space";
import { LevelTabs } from "../components/CourseTabs";

const intro: Record<Section, string> = {
  Vocabulary: "Topic words for each week: pronunciation, translation, flashcards and a test before speaking class.",
  Grammar: "Essential grammar — explanation with examples and an auto-checked exercise.",
  Writing: "Task 1 reports and Task 2 essays — plan, draft and get band feedback.",
  Speaking: "Parts 1–3: ideas, vocabulary and fluent answers before we meet.",
  Listening: "Recordings, note-taking and question types to practise at home.",
  Reading: "Passages, skimming and scanning strategies, question practice.",
  Practice: "The third class of every week: we practise everything from the week together.",
};

export default function Lessons({ space = "ielts" }: { space?: Space }) {
  const { section } = useParams<{ section?: Section }>();
  const { isAdmin, profile } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [sch, setSch] = useState<Schedule>({ sessions: [], access: [] });
  const [filter, setFilter] = useState<Section | "All">(section ?? "All");
  const [q, setQ] = useState("");
  const [course, setCourse] = useState<CourseId>(space === "ge" ? lastLevel : "ielts");
  useEffect(() => setFilter(section ?? "All"), [section]);

  useEffect(() => {
    (async () => {
      const [l, t] = await Promise.all([
        supabase.from("lessons").select("*").order("created_at", { ascending: false }),
        supabase.from("tasks").select("*"),
      ]);
      setLessons((l.data ?? []) as Lesson[]);
      setTasks((t.data ?? []) as Task[]);
      if (!isAdmin && profile) { setWork(await loadWork(profile.id)); setSch(await loadSchedule(profile.id)); }
    })();
  }, [isAdmin, profile]);

  async function create(sec: Section) {
    const { data, error } = await supabase.from("lessons").insert({ course, section: sec, title: `New ${sec} lesson` }).select().single();
    if (error) return toast(error.message);
    nav(`/lessons/${data.id}/edit`);
  }

  if (!lessons) return <Spinner />;
  // in course order: week 1, week 2 … (then section order), lessons without a week number last, by name
  const wk = (t: string) => { const m = t.match(/^W(\d+)\./); return m ? +m[1] : 999; };
  const ORDER = ["Vocabulary", "Grammar", "Writing", "Speaking", "Reading", "Listening", "Practice"];
  const shown = lessons.filter((l) => (!isAdmin || (l.course ?? "ielts") === course) && (filter === "All" || l.section === filter) && fuzzyMatch(q, `${l.title} ${l.topic ?? ""} ${l.section}`))
    .sort((a, b) => wk(a.title) - wk(b.title) || ORDER.indexOf(a.section) - ORDER.indexOf(b.section) || a.title.localeCompare(b.title));
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">{section ? "Section" : isAdmin ? courseTitle(course) : "Lesson library"}</div>
          <h1>{section ? <>{section} <em>lessons</em></> : <>All <em>lessons</em></>}</h1>
          <p className="lede">{section ? intro[section] : "Every lesson follows one format: before-class study, materials, homework — then we meet."}</p>
        </div>
        {isAdmin && <button className="btn fill" onClick={() => create(filter === "All" ? "Writing" : filter)}>{Icon.plus} New lesson</button>}
      </div>
      {isAdmin && space === "ge" && <div style={{ marginBottom: 12 }}><LevelTabs value={course} onChange={setCourse} /></div>}
      <div className="row" style={{ marginBottom: 24, gap: 12, flexWrap: "wrap" }}>
        {!section && (
          <div className="tabs">
            {(["All", ...SECTIONS] as const).map((s) => <button key={s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>{s}</button>)}
          </div>
        )}
        <input className="input search-in" style={{ maxWidth: 280 }} placeholder="Search lessons… (typos are fine)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {shown.length === 0 ? (
        <Empty title={isAdmin ? "No lessons yet" : "Nothing here yet"}>
          {q ? <p>Nothing matches “{q}”.</p> : isAdmin ? <p>Create the first lesson — it takes a minute.</p> : <p>Your teacher will open lessons for you here.</p>}
        </Empty>
      ) : (
        <div className="grid g3">
          {shown.map((l) => {
            const lt = tasks.filter((t) => t.lesson_id === l.id);
            const pr = work ? lessonProgress(lt, work) : null;
            const done = !!pr && pr.total > 0 && pr.done === pr.total;
            const due = isAdmin ? null : dueFor(l.id, sch);
            const wk = isAdmin ? null : weekOf(l.id, sch);
            return (
              <Link key={l.id} to={isAdmin ? `/lessons/${l.id}/edit` : `/lessons/${l.id}`} className={`lesson-card sec-${l.section}`}>
                <div className="row between"><SectionPill s={l.section} />{!isAdmin && <Deadline date={due} done={done} />}</div>
                <h3>{l.title}</h3>
                {l.topic && <div className="muted small">{l.topic}</div>}
                {pr && pr.total > 0 && <div className="progress" title={`${pr.done}/${pr.total} tasks`}><i style={{ width: `${(pr.done / pr.total) * 100}%` }} /></div>}
                <div className="meta">
                  {!isAdmin && <span className="pill ghost">{Icon.clock} {due ? fmtDate(due) : "No date"}</span>}
                  {wk && <span className="pill">Week {wk}</span>}
                  <span className="workload" title="Estimated homework time">{workload(lt) || "No tasks"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
