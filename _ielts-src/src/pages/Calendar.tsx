import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { ClassSession, Lesson, Profile } from "../lib/types";
import { loadSessions, sessionEnd } from "../lib/sessions";
import ClassBar from "../components/ClassBar";
import MySchedule from "./MySchedule";
import { Avatar, Empty, Icon, Modal, SectionPill, Spinner, useToast } from "../components/ui";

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
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  async function load() {
    const [s, l, p] = await Promise.all([
      loadSessions(isAdmin ? undefined : profile?.id),
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      isAdmin ? supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null).order("full_name") : Promise.resolve({ data: [] }),
    ]);
    setSessions(s); setLessons((l.data ?? []) as Lesson[]); setStudents((p.data ?? []) as Profile[]);
  }
  useEffect(() => { if (profile) load(); }, [profile?.id, isAdmin]);

  const lessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const name = (id: string) => { const s = studentById.get(id); return s?.full_name || s?.username || ""; };

  const shown = (sessions ?? []).filter((s) => filter === "all" || s.student_id === filter);
  const byDay = useMemo(() => {
    const m = new Map<string, ClassSession[]>();
    shown.forEach((s) => { const k = dayKey(new Date(s.starts_at)); m.set(k, [...(m.get(k) ?? []), s]); });
    return m;
  }, [shown]);

  // month grid starting Monday
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const todayKey = dayKey(new Date());
  const upcoming = shown.filter((s) => sessionEnd(s) > Date.now()).slice(0, 12);

  function openNew(day?: Date) {
    if (!isAdmin) return;
    const d = day ?? new Date();
    setForm({ students: filter !== "all" ? [filter] : [], date: toDateInput(d), time: "18:00", duration: 60, meet_url: "", lesson: AUTO, note: "", repeat: 1, section: "Writing" });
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
  }

  async function remove() {
    if (!form?.id || !confirm("Delete this class? The lesson stays open for the student.")) return;
    await supabase.from("class_sessions").delete().eq("id", form.id);
    setForm(null); load();
  }

  if (!sessions) return <Spinner />;
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Schedule</div>
          <h1>{isAdmin ? <>Class <em>calendar</em></> : <>My <em>classes</em></>}</h1>
          <p className="lede">{isAdmin
            ? "Plan classes for each student. Attach a lesson, or leave it on “auto” — the next lesson you open to that student is attached for you."
            : "Your classes with the Meet link. Finish the lesson's homework before each class."}</p>
        </div>
        {isAdmin && <div className="row">
          <select className="input" style={{ width: "auto" }} value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All students</option>{students.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.username}</option>)}
          </select>
          <button className="btn fill" onClick={() => openNew()}>{Icon.plus} Schedule class</button>
        </div>}
      </div>

      <div className="cal-layout">
        <div className="card" style={{ padding: 18 }}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
            <h3>{month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h3>
            <button className="icon-btn" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
          </div>
          <div className="cal-grid">
            {DAYS.map((d) => <div key={d} className="cal-dow">{d}</div>)}
            {cells.map((d) => {
              const k = dayKey(d);
              const items = byDay.get(k) ?? [];
              return (
                <div key={k} className={`cal-cell ${d.getMonth() !== month.getMonth() ? "out" : ""} ${k === todayKey ? "today" : ""} ${isAdmin ? "click" : ""}`}
                  onClick={() => openNew(d)}>
                  <span className="cal-num">{d.getDate()}</span>
                  {items.map((s) => {
                    const l = s.lesson_id ? lessonById.get(s.lesson_id) : null;
                    return (
                      <button key={s.id} className={`cal-ev ${l?.section ?? s.section ?? ""}`} onClick={(e) => { e.stopPropagation(); isAdmin ? openEdit(s) : null; }}
                        title={`${time(s.starts_at)} ${isAdmin ? name(s.student_id) : ""} ${l ? "· " + l.title : ""}`}>
                        <b>{time(s.starts_at)}</b> {isAdmin ? name(s.student_id).split(" ")[0] : (l?.title ?? "Class")}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <h2>Upcoming</h2>
          {upcoming.length === 0 ? <Empty title="No classes planned">{isAdmin && <p>Click a day in the calendar to schedule one.</p>}</Empty> : (
            <div className="stack" style={{ gap: 10 }}>
              {upcoming.map((s) => {
                const l = s.lesson_id ? lessonById.get(s.lesson_id) : null;
                const st = studentById.get(s.student_id);
                return (
                  <div key={s.id} className="card plain tight up-card">
                    <div className="up-top">
                      <div className="up-when">
                        <b>{new Date(s.starts_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</b>
                        <span>{time(s.starts_at)}</span>
                      </div>
                      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        {s.week ? <span className="pill ghost">Week {s.week}</span> : null}
                        {isAdmin && <button className="icon-btn" title="Edit" onClick={() => openEdit(s)}>{Icon.edit}</button>}
                      </div>
                    </div>
                    {isAdmin && st && <div className="row" style={{ gap: 8 }}><Avatar p={st} /><span>{st.full_name || st.username}</span></div>}
                    <div className="up-what">
                      {(s.section || l?.section) && <SectionPill s={(s.section || l?.section)!} />}
                      <span>{(s.section || l?.section) ? `${s.section || l?.section} class` : "Class with your teacher"}</span>
                    </div>
                    {isAdmin && (l
                      ? <Link to={`/lessons/${l.id}/edit`} className="muted small">Lesson: {l.title}</Link>
                      : <span className="muted small">{s.auto_link ? "Lesson: auto — the next lesson you open to this student" : "No lesson attached"}</span>)}
                    {s.note && <div className="muted small">{s.note}</div>}
                    <ClassBar session={s} lesson={l} who={isAdmin ? (st?.full_name || st?.username || undefined) : undefined} compact="labeled" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {form && (
        <Modal title={form.id ? "Edit class" : "Schedule a class"} onClose={() => setForm(null)}
          foot={<>
            {form.id && <button className="btn danger sm" style={{ marginRight: "auto" }} onClick={remove}>{Icon.trash} Delete</button>}
            <button className="btn quiet sm" onClick={() => setForm(null)}>Cancel</button>
            <button className="btn fill sm" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          </>}>
          <div className="stack">
            <div className="f" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>{form.id ? "Student" : "Students"}</span>
              {form.id ? <div className="row"><Avatar p={studentById.get(form.students[0]) ?? null} /> {name(form.students[0])}</div> : (
                <div className="grid g2" style={{ gap: 4, maxHeight: 170, overflow: "auto" }}>
                  {students.map((s) => (
                    <label key={s.id} className={`check ${form.students.includes(s.id) ? "on" : ""}`}>
                      <input type="checkbox" checked={form.students.includes(s.id)}
                        onChange={() => setForm({ ...form, students: form.students.includes(s.id) ? form.students.filter((x) => x !== s.id) : [...form.students, s.id] })} />
                      <span>{s.full_name || s.username}</span>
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
            <label className="f">Class type
              <select className="input" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
                <option value="Writing">Writing</option><option value="Speaking">Speaking</option><option value="">Any</option>
              </select></label>
            <label className="f">Lesson<span className="hint">The student gets access to it and its files, and its homework is due before this class</span>
              <select className="input" value={form.lesson} onChange={(e) => setForm({ ...form, lesson: e.target.value })}>
                <option value={AUTO}>Auto — attach the next {form.section || ""} lesson I open to this student</option>
                <option value="">No lesson</option>
                {lessons.map((l) => <option key={l.id} value={l.id}>{l.section} · {l.title}</option>)}
              </select></label>
            <label className="f">Google Meet link<span className="hint">Optional</span>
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
