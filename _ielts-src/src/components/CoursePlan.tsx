import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { ClassSession, Lesson, LessonAccess, Profile, Section } from "../lib/types";
import { loadSchedule, shortDate, weekRange, currentWeek, type Schedule } from "../lib/sessions";
import ClassBar from "./ClassBar";
import { applyProgram } from "../lib/program";
import { Icon, SectionPill, Spinner, useToast } from "./ui";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10); };
const mondayOf = (iso: string) => { const d = new Date(`${iso}T00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Teacher's week-by-week plan for one student. */
export default function CoursePlan({ student, onChanged }: { student: Profile; onChanged: () => void }) {
  const toast = useToast();
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [setup, setSetup] = useState(!student.course_weeks);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    weeks: student.course_weeks ?? 8, start: student.course_start ?? nextMonday(),
    days: [1, 3] as number[], time: "18:00", duration: 60, first: "Writing" as Section, meet: "",
  });

  async function load() {
    const [s, l] = await Promise.all([loadSchedule(student.id), supabase.from("lessons").select("*").order("created_at")]);
    setSch(s); setLessons((l.data ?? []) as Lesson[]);
  }
  useEffect(() => { load(); }, [student.id]);

  async function generate() {
    if (!f.days.length) return toast("Choose at least one class day");
    const start = mondayOf(f.start);
    const future = (sch?.sessions ?? []).filter((s) => s.week != null && new Date(s.starts_at).getTime() > Date.now());
    if (future.length && !confirm(`Replace ${future.length} planned future classes with a new plan? Attached lessons stay open for the student.`)) return;
    setBusy(true);
    if (future.length) await supabase.from("class_sessions").delete().in("id", future.map((s) => s.id));
    const days = [...f.days].sort((a, b) => a - b);
    const rows = [];
    let n = 0;
    for (let w = 1; w <= f.weeks; w++) {
      for (const d of days) {
        const at = new Date(`${start}T${f.time}`);
        at.setDate(at.getDate() + (w - 1) * 7 + d);
        if (at.getTime() < Date.now()) { n++; continue; }
        const section: Section = (n % 2 === 0) === (f.first === "Writing") ? "Writing" : "Speaking";
        rows.push({ student_id: student.id, starts_at: at.toISOString(), duration_min: f.duration, meet_url: f.meet.trim(), section, week: w, auto_link: true });
        n++;
      }
    }
    const { error } = await supabase.from("class_sessions").insert(rows);
    if (!error) await supabase.from("profiles").update({ course_weeks: f.weeks, course_start: start }).eq("id", student.id);
    setBusy(false);
    if (error) return toast(error.message);
    toast(`${rows.length} classes planned over ${f.weeks} weeks`);
    try {
      const fresh = await supabase.from("class_sessions").select("*").eq("student_id", student.id);
      await applyProgram({ ...student, course_weeks: f.weeks, course_start: start }, (fresh.data ?? []) as ClassSession[]);
    } catch { /* programme may be empty — fine */ }
    setSetup(false); onChanged(); load();
  }

  async function setClassLesson(s: ClassSession, lessonId: string) {
    const { error } = await supabase.from("class_sessions").update({ lesson_id: lessonId || null, auto_link: !lessonId }).eq("id", s.id);
    if (error) return toast(error.message);
    load(); onChanged();
  }

  async function addSelfStudy(week: number, lessonId: string) {
    if (!lessonId || !student.course_start) return;
    const { end } = weekRange(student.course_start, week);
    const { error } = await supabase.from("lesson_access").upsert({ student_id: student.id, lesson_id: lessonId, week, due_at: end.toISOString() });
    if (error) return toast(error.message);
    const { data: lm } = await supabase.from("lesson_materials").select("material_id").eq("lesson_id", lessonId);
    if (lm?.length) await supabase.from("material_access").upsert(lm.map((m: any) => ({ student_id: student.id, material_id: m.material_id })), { ignoreDuplicates: true });
    load(); onChanged();
  }
  async function removeSelfStudy(a: LessonAccess) {
    await supabase.from("lesson_access").delete().eq("student_id", a.student_id).eq("lesson_id", a.lesson_id);
    load(); onChanged();
  }

  if (!sch) return <Spinner />;
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const bySection = (s: Section) => lessons.filter((l) => l.section === s);
  const weeks = student.course_weeks ?? 0;
  const cw = currentWeek(student.course_start, student.course_weeks);

  return (
    <div className="stack lg">
      {setup ? (
        <div className="card">
          <h3 style={{ marginBottom: 4 }}>{weeks ? "Rebuild the course plan" : "Set up the course"}</h3>
          <p className="muted small" style={{ marginBottom: 16 }}>Classes alternate Writing and Speaking. Listening and Reading are self-study — you add them to each week below.</p>
          <div className="grid g3">
            <label className="f">Number of weeks<input className="input" type="number" min={1} max={52} value={f.weeks} onChange={(e) => setF({ ...f, weeks: Math.max(1, Math.min(52, +e.target.value || 1)) })} /></label>
            <label className="f">Starts (week of)<input className="input" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
            <label className="f">First class is
              <select className="input" value={f.first} onChange={(e) => setF({ ...f, first: e.target.value as Section })}><option>Writing</option><option>Speaking</option></select></label>
          </div>
          <div className="f" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 16 }}>
            <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>Class days</span>
            <div className="row" style={{ gap: 4 }}>
              {DOW.map((d, i) => (
                <label key={d} className={`check ${f.days.includes(i) ? "on" : ""}`}>
                  <input type="checkbox" checked={f.days.includes(i)} onChange={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i] })} /> {d}
                </label>
              ))}
            </div>
          </div>
          <div className="grid g3" style={{ marginTop: 16 }}>
            <label className="f">Time<input className="input" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
            <label className="f">Length
              <select className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: +e.target.value })}>{[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
            <label className="f">Google Meet link<span className="hint">Optional, used for every class</span>
              <input className="input" placeholder="https://meet.google.com/…" value={f.meet} onChange={(e) => setF({ ...f, meet: e.target.value })} /></label>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn fill" disabled={busy} onClick={generate}>{busy ? "Planning…" : `Plan ${f.weeks} weeks · ${f.weeks * f.days.length} classes`}</button>
            {weeks > 0 && <button className="btn quiet" onClick={() => setSetup(false)}>Cancel</button>}
          </div>
        </div>
      ) : (
        <div className="row between">
          <button className="btn fill sm" onClick={async () => {
            try { const n = await applyProgram(student, sch?.sessions ?? []); toast(`Programme opened: ${n} lessons placed into weeks`); load(); onChanged(); }
            catch (e: any) { toast(e.message); }
          }}>Open the weekly programme to this student</button>
          <p className="muted">{weeks} weeks from {shortDate(`${student.course_start}T00:00`)} · now in week {cw}. Single classes can be moved in the <Link to="/calendar">Calendar</Link>.</p>
          <button className="btn quiet sm" onClick={() => setSetup(true)}>Rebuild plan</button>
        </div>
      )}

      {weeks > 0 && student.course_start && Array.from({ length: weeks }, (_, i) => i + 1).map((w) => {
        const { start, end } = weekRange(student.course_start!, w);
        const classes = sch.sessions.filter((s) => s.week === w);
        const self = sch.access.filter((a) => a.week === w && ["Listening", "Reading"].includes(lessonMap.get(a.lesson_id)?.section ?? ""));
        return (
          <div key={w} className={`card week-card ${w === cw ? "now" : ""}`}>
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3>Week {w} <span className="muted small" style={{ fontFamily: "var(--sans)" }}>{shortDate(start)} – {shortDate(end)}</span></h3>
              {w === cw && <span className="pill warn">This week</span>}
            </div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Classes</div>
            <div className="list" style={{ marginBottom: 14 }}>
              {classes.length === 0 && <div className="muted small">No classes this week.</div>}
              {classes.map((s) => {
                const sec = (s.section ?? "Writing") as Section;
                const l = s.lesson_id ? lessonMap.get(s.lesson_id) : null;
                return (
                  <div key={s.id}>
                    <SectionPill s={sec} />
                    <span style={{ width: 120 }} className="small"><b>{new Date(s.starts_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}</b> {time(s.starts_at)}</span>
                    <select className="input" style={{ flex: 1 }} value={s.lesson_id ?? ""} onChange={(e) => setClassLesson(s, e.target.value)}>
                      <option value="">{s.auto_link ? `Auto — next ${sec} lesson I open` : "No lesson"}</option>
                      {bySection(sec).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                    </select>
                    {l && <Link className="icon-btn" title="Open lesson" to={`/lessons/${l.id}/edit`}>{Icon.edit}</Link>}
                    <ClassBar session={s} lesson={l} who={student.full_name || student.username || undefined} compact />
                  </div>
                );
              })}
            </div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>Self-study · due {shortDate(end)}</div>
            <div className="list">
              {self.map((a) => { const l = lessonMap.get(a.lesson_id)!; return (
                <div key={a.lesson_id}><SectionPill s={l.section} /><span className="grow"><b>{l.title}</b></span>
                  <Link className="icon-btn" title="Edit" to={`/lessons/${l.id}/edit`}>{Icon.edit}</Link>
                  <button className="icon-btn danger" title="Remove from this week" onClick={() => removeSelfStudy(a)}>{Icon.x}</button></div>
              ); })}
              <div>
                {(["Listening", "Reading"] as Section[]).map((sec) => (
                  <select key={sec} className="input" style={{ flex: 1 }} value="" onChange={(e) => addSelfStudy(w, e.target.value)}>
                    <option value="">+ Add {sec} lesson</option>
                    {bySection(sec).filter((x) => !self.some((a) => a.lesson_id === x.id)).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                  </select>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
