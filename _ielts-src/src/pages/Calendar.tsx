import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { ClassSession, Lesson, Profile } from "../lib/types";
import { loadSessions, sessionEnd } from "../lib/sessions";
import { sharedRoom } from "../lib/google";
import { city, myTz, theirTime } from "../lib/tz";
import MySchedule from "./MySchedule";
import { SECTIONS } from "../lib/types";
import { CourseBadge, SpaceTabs } from "../components/CourseTabs";
import { coursesFor, inSpace, spacesOf, useStudentCourses, type SpaceFilter } from "../lib/space";
import { Avatar, Empty, Icon, Modal, Spinner, useToast, HoldButton } from "../components/ui";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const pad = (n: number) => String(n).padStart(2, "0");
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeInput = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

interface Form {
  id?: string; students: string[]; date: string; time: string; duration: number;
  meet_url: string; lesson: string; note: string; repeat: number; section: string;
}
const AUTO = "__auto";

export default function Calendar() {
  const { isAdmin: admin } = useAuth();
  return admin ? <ClassCalendar /> : <MySchedule />;
}

function ClassCalendar() {
  const { isAdmin, profile } = useAuth();
  const toast = useToast();
  const [sessions, setSessions] = useState<ClassSession[] | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [students, setStudents] = useState<Profile[]>([]);
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  // the calendar opens on the current week; the teacher can switch to 2 weeks or a month
  const [range, setRange] = useState<"week" | "2weeks" | "month">("week");
  const [anchor, setAnchor] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const sc = useStudentCourses();
  const [space, setSpace] = useState<SpaceFilter>("all");
  const [toCheck, setToCheck] = useState<{ id: string; student_id: string; title: string; submitted_at: string }[]>([]);
  const [days, setDays] = useState(7);
  const [picked, setPicked] = useState<string | null>(null); // a day chosen in the calendar
  const [limit, setLimit] = useState(14);                    // rows shown in "Coming up"

  async function load() {
    const [s, l, p] = await Promise.all([
      loadSessions(isAdmin ? undefined : profile?.id),
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      isAdmin ? supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null).order("full_name") : Promise.resolve({ data: [] }),
    ]);
    setSessions(s); setLessons((l.data ?? []) as Lesson[]); setStudents((p.data ?? []) as Profile[]);
    const { data: sub } = await supabase.from("writing_docs").select("id,student_id,title,submitted_at").eq("status", "submitted");
    setToCheck((sub ?? []) as any);
  }
  useEffect(() => { if (profile) load(); }, [profile?.id, isAdmin]);

  const lessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const name = (id: string) => { const s = studentById.get(id); return s?.full_name || s?.username || ""; };
  const local = (id: string, at: string) => theirTime(at, studentById.get(id)?.timezone);

  const coursesOf = (s: ClassSession) => coursesFor(sc[s.student_id], s.lesson_id ? lessonById.get(s.lesson_id)?.course : null);
  const tint = (s: ClassSession) => { const x = spacesOf(coursesOf(s)); return x.length === 1 ? x[0] : ""; };
  const pickable = students.filter((s) => inSpace(space, sc[s.id] ?? []));
  const shown = (sessions ?? []).filter((s) => (filter === "all" || s.student_id === filter) && inSpace(space, coursesOf(s)));
  const byDay = useMemo(() => {
    const m = new Map<string, ClassSession[]>();
    shown.forEach((s) => { const k = dayKey(new Date(s.starts_at)); m.set(k, [...(m.get(k) ?? []), s]); });
    return m;
  }, [shown]);

  // month grid starting Monday
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const span = range === "week" ? 7 : range === "2weeks" ? 14 : 42;
  const cells = range === "month"
    ? Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i))
    : Array.from({ length: span }, (_, i) => new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + i));
  const step = (dir: number) => range === "month"
    ? setMonth(new Date(month.getFullYear(), month.getMonth() + dir, 1))
    : setAnchor(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + dir * span));
  const fmtD = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const heading = range === "month" ? month.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : `${fmtD(cells[0])} – ${fmtD(cells[cells.length - 1])} ${cells[cells.length - 1].getFullYear()}`;
  const todayKey = dayKey(new Date());
  // homework to check is due by that student's next class after it was sent (or in 2 days if no class is planned)
  const reviews = toCheck.filter((d) => (filter === "all" || d.student_id === filter) && inSpace(space, sc[d.student_id] ?? [])).map((d) => {
    const after = new Date(d.submitted_at ?? Date.now()).getTime();
    const next = (sessions ?? []).filter((x) => x.student_id === d.student_id && new Date(x.starts_at).getTime() > after)
      .sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at))[0];
    return { ...d, due: next ? new Date(next.starts_at) : new Date(after + 2 * 86400000) };
  });
  const reviewsByDay = new Map<string, typeof reviews>();
  reviews.forEach((r) => { const k = dayKey(r.due); reviewsByDay.set(k, [...(reviewsByDay.get(k) ?? []), r]); });
  const nowMs = Date.now();
  type Ag = { at: Date; cls?: ClassSession; rev?: (typeof reviews)[number] };
  const agendaAll: Ag[] = [
    ...shown.filter((x) => sessionEnd(x) > nowMs).map((x) => ({ at: new Date(x.starts_at), cls: x })),
    ...reviews.map((r) => ({ at: r.due.getTime() < nowMs ? new Date(nowMs) : r.due, rev: r })),
  ].sort((a, b) => +a.at - +b.at);
  const inRange = agendaAll.filter((a) => +a.at <= nowMs + days * 86400000);
  const agenda = inRange.slice(0, limit);
  const hiddenAg = inRange.length - agenda.length;
  const moreAg = agendaAll.length - inRange.length;
  const agGroups: [string, Ag[]][] = [];
  agenda.forEach((a) => { const k = dayKey(a.at); const g = agGroups.find((x) => x[0] === k); g ? g[1].push(a) : agGroups.push([k, [a]]); });

  function openNew(day?: Date) {
    if (!isAdmin) return;
    const d = day ?? new Date();
    // smart defaults: the same time, length and meeting link as this student's (or your) last class
    const pool = (sessions ?? []).filter((x) => filter === "all" || x.student_id === filter);
    const last = [...pool].sort((x, y) => new Date(y.starts_at).getTime() - new Date(x.starts_at).getTime())[0];
    const lt = last ? new Date(last.starts_at) : null;
    setForm({ students: filter !== "all" ? [filter] : [], date: toDateInput(d), time: lt ? toTimeInput(lt) : "18:00", duration: last?.duration_min ?? 60,
      meet_url: filter !== "all" ? sharedRoom(pool) : "", lesson: AUTO, note: "", repeat: 1, section: last?.section ?? "Writing" });
  }
  function openEdit(s: ClassSession) {
    if (!isAdmin) return;
    const d = new Date(s.starts_at);
    setForm({ id: s.id, students: [s.student_id], date: toDateInput(d), time: toTimeInput(d), duration: s.duration_min,
      meet_url: s.meet_url ?? "", lesson: s.lesson_id ?? (s.auto_link ? AUTO : ""), note: s.note ?? "", repeat: 1, section: s.section ?? "" });
  }

  async function save() {
    if (!form) return;
    if (!form.students.length) return toast("Choose a student");
    setBusy(true);
    const start = new Date(`${form.date}T${form.time}`);
    const base = {
      duration_min: form.duration, meet_url: form.meet_url.trim(), note: form.note,
      lesson_id: form.lesson && form.lesson !== AUTO ? form.lesson : null, auto_link: form.lesson === AUTO,
      section: (form.lesson && form.lesson !== AUTO ? lessonById.get(form.lesson)?.section : form.section) || null,
    };
    let error;
    if (form.id) {
      ({ error } = await supabase.from("class_sessions").update({ ...base, starts_at: start.toISOString() }).eq("id", form.id));
    } else {
      const rows = [];
      for (let w = 0; w < Math.max(1, form.repeat); w++) {
        const d = new Date(start); d.setDate(d.getDate() + 7 * w);
        for (const st of form.students)
          // a chosen lesson goes to the first class only; later weekly classes pick up lessons automatically
          rows.push({ ...base, student_id: st, starts_at: d.toISOString(), lesson_id: w === 0 ? base.lesson_id : null, auto_link: w === 0 ? base.auto_link : true });
      }
      ({ error } = await supabase.from("class_sessions").insert(rows));
    }
    setBusy(false);
    if (error) return toast(error.message);
    toast(form.id ? "Class updated" : "Class scheduled");
    setForm(null); load();
    if (!base.meet_url) setTimeout(load, 12000); // the Meet link arrives a few seconds later
  }

  async function remove() {
    if (!form?.id) return;
    await supabase.from("class_sessions").delete().eq("id", form.id);
    setForm(null); load();
  }

  if (!sessions) return <Spinner />;
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Schedule</div>
          <h1>{isAdmin ? <>Classes and <em>deadlines</em></> : <>My <em>classes</em></>}</h1>
          <p className="lede">{isAdmin
            ? `Classes with your students and the homework to check before each next class. Times are in your time (${city(myTz())}); a student's local time is shown next to it when it differs.`
            : "Your classes with the Meet link. Finish the lesson's homework before each class."}</p>
        </div>
        {isAdmin && <div className="row">
          <select className="input" style={{ width: "auto" }} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All students</option>{pickable.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.username}</option>)}
          </select>
          <button className="btn fill" onClick={() => openNew()}>{Icon.plus} Schedule class</button>
        </div>}
      </div>

      <div style={{ marginBottom: 16 }}><SpaceTabs value={space} onChange={(v) => { setSpace(v); setFilter("all"); }} /></div>
      <div className="cal-layout">
        <div className="card" style={{ padding: 18 }}>
          <div className="row between" style={{ marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
            <div className="tabs sm">
              {([["week", "Week"], ["2weeks", "2 weeks"], ["month", "Month"]] as const).map(([v, t]) =>
                <button key={v} className={range === v ? "on" : ""} onClick={() => { setRange(v); setPicked(null); }}>{t}</button>)}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="icon-btn" title="Previous" onClick={() => step(-1)}>‹</button>
              <h3 style={{ minWidth: 190, textAlign: "center" }}>{heading}</h3>
              <button className="icon-btn" title="Next" onClick={() => step(1)}>›</button>
              <button className="btn quiet sm" onClick={() => { const d = new Date(); d.setHours(0, 0, 0, 0); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); setAnchor(d); }}>Today</button>
            </div>
          </div>
          <div className={`cal-grid ${range}`}>
            {DAYS.map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {cells.map((d) => {
              const k = dayKey(d);
              const items = byDay.get(k) ?? [];
              return (
                <div key={k} className={`cal-cell click fixed-${range} ${range === "month" && d.getMonth() !== month.getMonth() ? "out" : ""} ${k === todayKey ? "today" : ""} ${picked === k ? "picked" : ""}`}
                  onClick={() => setPicked(picked === k ? null : k)} title="Show this day">
                  <span className="cal-num">{d.getDate()}</span>
                  {(() => {
                    const revs = reviewsByDay.get(k) ?? [];
                    const chips = [
                      ...items.map((s) => {
                        const l = s.lesson_id ? lessonById.get(s.lesson_id) : null;
                        return <button key={s.id} className={`cal-ev sp-${tint(s)}`} onClick={(e) => { e.stopPropagation(); openEdit(s); }}
                          title={`${time(s.starts_at)} ${name(s.student_id)} · ${s.section ?? l?.section ?? "class"}`}>
                          <b>{time(s.starts_at)}</b> {name(s.student_id).split(" ")[0]}</button>;
                      }),
                      ...revs.map((r) => <Link key={r.id} to={`/writing/${r.id}`} className="cal-ev due" onClick={(e) => e.stopPropagation()} title={`Check by this class: ${name(r.student_id)} — ${r.title}`}>✎ {name(r.student_id).split(" ")[0]}</Link>),
                    ];
                    const MAX = range === "week" ? 6 : 3;
                    return <>{chips.slice(0, MAX)}{chips.length > MAX && <span className="cal-more">+{chips.length - MAX} more</span>}</>;
                  })()}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          {picked ? (() => {
            const day = cells.find((c) => dayKey(c) === picked) ?? new Date();
            const cls = (byDay.get(picked) ?? []).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
            const revs = reviewsByDay.get(picked) ?? [];
            return (
              <div className="day-panel">
                <div className="row between" style={{ alignItems: "baseline" }}>
                  <h2 style={{ margin: 0 }}>{day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</h2>
                  <button className="btn quiet sm" onClick={() => setPicked(null)}>← Coming up</button>
                </div>
                <button className="btn fill sm" style={{ margin: "12px 0", width: "100%" }} onClick={() => openNew(day)}>{Icon.plus} Schedule a class on this day</button>
                {cls.length === 0 && revs.length === 0 && <p className="muted small">Nothing planned on this day.</p>}
                <div className="ag-day">
                  {cls.map((c) => (
                    <div key={c.id} className="ag-item cls">
                      <span className="ag-time">{time(c.starts_at)}</span>
                      <div className="grow"><b>{name(c.student_id) || "Student"} <CourseBadge courses={coursesOf(c)} /></b><span className="muted small">{c.section ? `${c.section} class` : "Class"}{c.week ? ` · week ${c.week}` : ""}{local(c.student_id, c.starts_at) ? ` · ${local(c.student_id, c.starts_at)}` : ""}</span></div>
                      {c.meet_url && <a className="icon-btn" href={c.meet_url} target="_blank" rel="noreferrer" title="Open Meet">{Icon.ext}</a>}
                      <button className="icon-btn" title="Edit" onClick={() => openEdit(c)}>{Icon.edit}</button>
                    </div>
                  ))}
                  {revs.map((r) => (
                    <Link key={r.id} to={`/writing/${r.id}`} className="ag-item"><span className="ag-time">Check</span>
                      <div className="grow"><b>{name(r.student_id)}</b><span className="muted small">{r.title}</span></div></Link>
                  ))}
                </div>
              </div>
            );
          })() : <>
          <div className="row between" style={{ alignItems: "baseline" }}>
            <h2 style={{ margin: 0 }}>Coming up</h2>
            <span className="muted small">Next {days} days</span>
          </div>
          {reviews.length > 0 && <Link to="/reviews" className="ag-late" style={{ display: "block", textDecoration: "none", margin: "10px 0" }}>{reviews.length} {reviews.length === 1 ? "piece" : "pieces"} of homework to check →</Link>}
          {agGroups.length === 0 ? <Empty title="Nothing in the next days">{isAdmin && <p>Click a day in the calendar to schedule a class.</p>}</Empty> : (
            <div className="stack" style={{ gap: 12, marginTop: 10 }}>
              {agGroups.map(([k, its]) => (
                <div key={k} className="ag-day">
                  <div className="ag-date">{k === todayKey ? "Today" : its[0].at.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</div>
                  {its.map((a) => a.cls ? (
                    <div key={a.cls.id} className="ag-item cls">
                      <span className="ag-time">{time(a.cls.starts_at)}</span>
                      <div className="grow"><b>{name(a.cls.student_id) || "Student"} <CourseBadge courses={coursesOf(a.cls)} /></b>
                        <span className="muted small">{a.cls.section ? `${a.cls.section} class` : "Class"}{a.cls.week ? ` · week ${a.cls.week}` : ""}{local(a.cls.student_id, a.cls.starts_at) ? ` · ${local(a.cls.student_id, a.cls.starts_at)}` : ""}</span></div>
                      {a.cls.meet_url && <a className="icon-btn" href={a.cls.meet_url} target="_blank" rel="noreferrer" title="Open Meet">{Icon.ext}</a>}
                      <button className="icon-btn" title="Edit" onClick={() => openEdit(a.cls!)}>{Icon.edit}</button>
                    </div>
                  ) : (
                    <Link key={a.rev!.id} to={`/writing/${a.rev!.id}`} className={`ag-item ${a.rev!.due.getTime() < nowMs ? "late" : ""}`}>
                      <span className="ag-time">Check</span>
                      <div className="grow"><b>{name(a.rev!.student_id) || "Student"}</b><span className="muted small">{a.rev!.title} · before the next class</span></div>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          )}
          {(moreAg > 0 || hiddenAg > 0) && <button className="btn quiet sm" style={{ marginTop: 12, width: "100%" }} onClick={() => hiddenAg > 0 ? setLimit(limit + 14) : setDays(days + 7)}>{hiddenAg > 0 ? `Show ${Math.min(14, hiddenAg)} more` : "Show more · next week"}</button>}
          </>}
        </div>
      </div>

      {form && (
        <Modal title={form.id ? "Edit class" : "Schedule a class"} onClose={() => setForm(null)}
          foot={<>
            {form.id && <span style={{ marginRight: "auto" }}><HoldButton title="Hold to delete this class (the lesson stays open)" onConfirm={remove}>{Icon.trash} Hold to delete</HoldButton></span>}
            <button className="btn quiet sm" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn fill sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          </>}>
          <div className="stack">
            <div className="f" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>{form.id ? "Student" : "Students"}</span>
              {form.id ? <div className="row"><Avatar p={studentById.get(form.students[0]) ?? null} /> {name(form.students[0])}</div> : (
                <div className="grid g2" style={{ gap: 4, maxHeight: 170, overflow: "auto" }}>
                  {pickable.map((s) => (
                    <label key={s.id} className={`check ${form.students.includes(s.id) ? "on" : ""}`}>
                      <input type="checkbox" checked={form.students.includes(s.id)}
                        onChange={() => setForm({ ...form, students: form.students.includes(s.id) ? form.students.filter((x) => x !== s.id) : [...form.students, s.id] })} />
                      <span>{s.full_name || s.username} <CourseBadge courses={sc[s.id] ?? []} /></span>
                    </label>
                  ))}
                  {!students.length && <span className="muted small">Create students first.</span>}
                </div>
              )}
            </div>
            <div className="grid g3">
              <label className="f">Date<input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
              <label className="f">Time<input className="input" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></label>
              <label className="f">Length
                <select className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: +e.target.value })}>
                  {[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
                </select></label>
            </div>
            {form.date && form.time && (() => {
              const at = new Date(`${form.date}T${form.time}`).toISOString();
              const notes = form.students.map((id) => ({ id, t: local(id, at) })).filter((x) => x.t);
              return (
                <div className="tz-note">
                  <span>Your time: <b>{form.time}</b> ({city(myTz())})</span>
                  {notes.map((x) => <span key={x.id}>{name(x.id).split(" ")[0]}: <b>{x.t}</b></span>)}
                  {form.students.length > 0 && notes.length === 0 && <span className="muted">Same time for the student.</span>}
                </div>
              );
            })()}
            <label className="f">Class type
              <select className="input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
                {SECTIONS.map((x) => <option key={x}>{x}</option>)}<option value="">Any</option>
              </select></label>
            <label className="f">Lesson<span className="hint">The student gets access to it and its files, and its homework is due before this class</span>
              <select className="input" value={form.lesson} onChange={(e) => setForm({ ...form, lesson: e.target.value })}>
                <option value={AUTO}>Auto — attach the next {form.section || ""} lesson I open to this student</option>
                <option value="">No lesson</option>
                {[...lessons].filter((l) => l.id === form.lesson || !form.students.length || form.students.every((id) => (sc[id] ?? []).includes((l.course ?? "ielts") as any)))
                  .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })).map((l) => <option key={l.id} value={l.id}>{l.section} · {l.title}</option>)}
              </select></label>
            <label className="f">Google Meet link<span className="hint">Leave empty to use the student’s permanent link</span>
              <input className="input" placeholder="https://meet.google.com/…" value={form.meet_url} onChange={(e) => setForm({ ...form, meet_url: e.target.value })} /></label>
            <label className="f">Note<span className="hint">Optional, the student sees it</span>
              <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
            {!form.id && (
              <label className="f">Repeat weekly
                <select className="input" value={form.repeat} onChange={(e) => setForm({ ...form, repeat: +e.target.value })}>
                  <option value={1}>No, one class</option>
                  {[4, 8, 12].map((n) => <option key={n} value={n}>{n} weeks</option>)}
                </select></label>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
