import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { ClassSession, Lesson, PracticeResult, Task } from "../lib/types";
import { loadSchedule, sessionEnd, weekRange, type Schedule } from "../lib/sessions";
import { loadWork, lessonProgress, type StudentWork } from "../lib/progress";
import { engnovateUrl, testForWeek } from "../lib/practice";
import ClassBar from "../components/ClassBar";
import { city, myTz } from "../lib/tz";
import { Empty, Icon, Spinner, SectionPill } from "../components/ui";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const time = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** One thing on the student's schedule: a class, a lesson's homework deadline, or the week's Cambridge practice. */
type Item =
  | { kind: "class"; at: Date; s: ClassSession; lesson: Lesson | null; section: string | null }
  | { kind: "due"; at: Date; lesson: Lesson; done: boolean; week: number | null }
  | { kind: "practice"; at: Date; week: number; skill: "reading" | "listening"; book: number; test: number; done: boolean };

const title = (l: Lesson) => l.title.replace(/^W\d+\.\s*/, "");

export default function MySchedule() {
  const { profile } = useAuth();
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [practice, setPractice] = useState<PracticeResult[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [showDone, setShowDone] = useState(false);
  const [days, setDays] = useState(7); // how far ahead "Coming up" looks

  useEffect(() => {
    if (!profile) return;
    Promise.all([
      loadSchedule(profile.id), supabase.from("lessons").select("*"), supabase.from("tasks").select("*"), loadWork(profile.id),
      supabase.from("practice_results").select("*").eq("student_id", profile.id),
    ]).then(([s, l, t, w, p]) => {
      setSch(s); setLessons((l.data ?? []) as Lesson[]); setTasks((t.data ?? []) as Task[]); setWork(w); setPractice((p.data ?? []) as PracticeResult[]);
    });
  }, [profile?.id]);

  const items = useMemo<Item[]>(() => {
    if (!sch || !work || !profile) return [];
    const byId = new Map(lessons.map((l) => [l.id, l]));
    const out: Item[] = [];
    for (const s of sch.sessions) {
      const l = s.lesson_id ? byId.get(s.lesson_id) ?? null : null;
      out.push({ kind: "class", at: new Date(s.starts_at), s, lesson: l, section: s.section || l?.section || null });
    }
    for (const a of sch.access) {
      const l = byId.get(a.lesson_id);
      if (!l || !a.due_at) continue;
      const p = lessonProgress(tasks.filter((t) => t.lesson_id === l.id), work);
      out.push({ kind: "due", at: new Date(a.due_at), lesson: l, week: a.week, done: p.total ? p.done === p.total : !!a.completed });
    }
    if (profile.course_start && profile.course_weeks) {
      for (let w = 1; w <= profile.course_weeks; w++) {
        const { end } = weekRange(profile.course_start, w);
        const at = new Date(end); at.setHours(23, 0, 0, 0);
        const { book, test } = testForWeek(w);
        for (const skill of ["reading", "listening"] as const)
          out.push({ kind: "practice", at, week: w, skill, book, test, done: practice.some((r) => r.book === book && r.test === test && r.skill === skill) });
      }
    }
    return out.sort((a, b) => a.at.getTime() - b.at.getTime());
  }, [sch, work, lessons, tasks, practice, profile]);

  if (!sch || !work) return <Spinner />;

  const byDay = new Map<string, Item[]>();
  items.forEach((it) => { const k = dayKey(it.at); byDay.set(k, [...(byDay.get(k) ?? []), it]); });
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const todayKey = dayKey(new Date());

  const now = Date.now();
  const isDone = (it: Item) => it.kind === "class" ? sessionEnd(it.s) < now || it.s.completed : it.done;
  const late = items.filter((it) => it.kind !== "class" && !it.done && it.at.getTime() < now);
  const upcomingAll = items.filter((it) => it.at.getTime() >= now - 86400000 && (showDone || !isDone(it)));
  const coming = upcomingAll.filter((it) => it.at.getTime() <= now + days * 86400000);
  const more = upcomingAll.length - coming.length;
  const groups: [string, Item[]][] = [];
  coming.forEach((it) => { const k = dayKey(it.at); const g = groups.find((x) => x[0] === k); g ? g[1].push(it) : groups.push([k, [it]]); });

  const chip = (it: Item) => {
    if (it.kind === "class") return <span className={`cal-ev ${it.section ?? ""}`} title={`${time(it.at)} · ${it.section ?? ""} class`}><b>{time(it.at)}</b> {it.section ?? "Class"} class</span>;
    if (it.kind === "due") return <Link to={`/lessons/${it.lesson.id}`} className={`cal-ev due ${it.done ? "ok" : ""}`} title={`Homework due: ${it.lesson.title}`}>{it.done ? "✓" : "◷"} {title(it.lesson)}</Link>;
    return <a href={engnovateUrl(it.skill, it.book, it.test)} target="_blank" rel="noreferrer" className={`cal-ev due ${it.done ? "ok" : ""}`} title={`Cambridge ${it.book} Test ${it.test} · ${it.skill}`}>{it.done ? "✓" : "◷"} Cambridge {it.skill}</a>;
  };

  const row = (it: Item, i: number) => {
    if (it.kind === "class") return (
      <div key={i} className="ag-item cls">
        <span className="ag-time">{time(it.at)}</span>
        <div className="grow"><div className="up-what">{it.section && <SectionPill s={it.section} />}<span>{it.section ? `${it.section} class` : "Class with your teacher"}</span></div>
          <ClassBar session={it.s} lesson={it.lesson} compact="labeled" /></div>
      </div>
    );
    if (it.kind === "due") return (
      <Link key={i} to={`/lessons/${it.lesson.id}`} className={`ag-item ${it.done ? "ok" : it.at.getTime() < now ? "late" : ""}`}>
        <span className="ag-time">{it.done ? "Done" : "Due"}</span>
        <div className="grow"><b>{title(it.lesson)}</b></div>
      </Link>
    );
    return (
      <a key={i} href={engnovateUrl(it.skill, it.book, it.test)} target="_blank" rel="noreferrer" className={`ag-item ${it.done ? "ok" : it.at.getTime() < now ? "late" : ""}`}>
        <span className="ag-time">{it.done ? "Done" : "Due"}</span>
        <div className="grow"><b>Cambridge {it.book} · Test {it.test} · {it.skill === "reading" ? "Reading" : "Listening"}</b></div>
      </a>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Schedule</div>
          <h1>My <em>schedule</em></h1>
          <p className="lede">Your classes and the dates to hand in homework, in your time ({city(myTz())}). Finish each lesson's homework before its class.</p>
        </div>
      </div>
      <div className="cal-layout">
        <div className="card" style={{ padding: 18 }}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <button className="icon-btn" title="Previous" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
            <h3>{month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h3>
            <button className="icon-btn" title="Next" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="cal-grid">
            {DAYS.map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {cells.map((d) => {
              const k = dayKey(d);
              return (
                <div key={k} className={`cal-cell fixed ${d.getMonth() !== month.getMonth() ? "out" : ""} ${k === todayKey ? "today" : ""} ${picked === k ? "picked" : ""}`}
                  onClick={() => (byDay.get(k) ?? []).length && setPicked(picked === k ? null : k)}>
                  <span className="cal-num">{d.getDate()}</span>
                  {/* classes are written out; homework is only counted, so the cell never grows */}
                  {(byDay.get(k) ?? []).filter((it) => it.kind === "class").map((it, i) => <span key={i} style={{ display: "contents" }}>{chip(it)}</span>)}
                  {(() => {
                    const due = (byDay.get(k) ?? []).filter((it) => it.kind !== "class");
                    if (!due.length) return null;
                    const left = due.filter((it) => !(it as any).done).length;
                    return <span className={`cal-count ${left ? "" : "ok"}`}>{left ? `${left} task${left === 1 ? "" : "s"} due` : `✓ ${due.length} done`}</span>;
                  })()}
                </div>
              );
            })}
          </div>
          <div className="cal-legend"><span><i className="lgd cls" /> Class</span><span><i className="lgd due" /> Homework due (number of tasks)</span><span><i className="lgd ok" /> Done</span><span className="muted small">Click a day to see its tasks</span></div>
          {picked && (byDay.get(picked) ?? []).length > 0 && (
            <div className="day-panel">
              <div className="row between"><b>{dayLabel(cells.find((c) => dayKey(c) === picked) ?? new Date())}</b><button className="icon-btn" title="Close" onClick={() => setPicked(null)}>{Icon.x}</button></div>
              <div className="stack" style={{ gap: 6, marginTop: 8 }}>{(byDay.get(picked) ?? []).map((it, i) => <span key={i} style={{ display: "contents" }}>{chip(it)}</span>)}</div>
            </div>
          )}
        </div>
        <div>
          <div className="row between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Coming up</h2>
            <label className="check small"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show done</label>
          </div>
          {late.length > 0 && <div className="ag-late">{late.length} {late.length === 1 ? "task is" : "tasks are"} overdue — see My course.</div>}
          <p className="muted small" style={{ margin: "-4px 0 10px" }}>Next {days} days</p>
          {groups.length === 0 ? <Empty title={more ? "Nothing in the next days" : "Nothing planned yet"}>{more ? "Press “Show more” to look further ahead." : "Your teacher will set up your classes."}</Empty> : (
            <div className="stack" style={{ gap: 14 }}>
              {groups.map(([k, its]) => (
                <div key={k} className="ag-day">
                  <div className="ag-date">{k === todayKey ? "Today" : dayLabel(its[0].at)}</div>
                  {its.map(row)}
                </div>
              ))}
            </div>
          )}
          {more > 0 && <button className="btn quiet sm" style={{ marginTop: 12, width: "100%" }} onClick={() => setDays(days + 7)}>Show more · next week</button>}
        </div>
      </div>
    </div>
  );
}
