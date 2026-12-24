import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { SECTIONS, type ClassSession, type Lesson, type LessonAccess, type Profile, type Section } from "../lib/types";
import { loadSchedule, shortDate, weekRange, currentWeek, type Schedule } from "../lib/sessions";
import { sharedRoom } from "../lib/google";
import ClassBar from "./ClassBar";
import { applyProgram } from "../lib/program";
import { courseOf, courseTitle, loadCourses, type CourseId } from "../lib/courses";
import { Icon, SectionPill, Spinner, useToast } from "./ui";

const DEFAULT_ORDER: Section[] = ["Speaking", "Writing", "Practice"];
const loadOrder = (): Section[] => { try { const v = JSON.parse(localStorage.getItem("class-order") || "null"); if (Array.isArray(v) && v.length === 3 && v.every((x) => SECTIONS.includes(x))) return v; } catch { /* default */ } return DEFAULT_ORDER; };
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const nextMonday = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10); };
const mondayOf = (iso: string) => { const d = new Date(`${iso}T00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Teacher's week-by-week plan for one student. */
export default function CoursePlan({ student, onChanged }: { student: Profile; onChanged: () => void }) {
  const toast = useToast();
  const [sch, setSch] = useState<Schedule | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [mine, setMine] = useState<CourseId[]>([]);
  const [course, setCourse] = useState<CourseId>("ielts"); // whose programme fills the weeks
  const pickCourse = (c: CourseId) => { setCourse(c); if (!student.course_weeks && c !== "ielts") setF((v) => ({ ...v, weeks: courseOf(c).weeks })); };
  const [setup, setSetup] = useState(!student.course_weeks);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    weeks: student.course_weeks ?? 8, start: student.course_start ?? nextMonday(),
    duration: 60, meet: "",
  });
  // one time per class day, e.g. Mon 14:00, Wed 16:00, Fri 18:00
  const [slots, setSlots] = useState<Record<number, string>>({ 0: "18:00", 2: "18:00" });
  // class type by order inside a week: 1st, 2nd, 3rd class
  const [order, setOrder] = useState<Section[]>(loadOrder);
  const typeAt = (i: number): Section => order[i] ?? order[order.length - 1];
  const setType = (i: number, v: Section) => { const n = order.slice(); n[i] = v; setOrder(n); try { localStorage.setItem("class-order", JSON.stringify(n)); } catch { /* ignore */ } };
  const [times, setTimes] = useState(false);
  const [typesOpen, setTypesOpen] = useState(false);
  const [fromWeek, setFromWeek] = useState(1);
  const days = Object.keys(slots).map(Number).sort((a, b) => a - b);

  async function load() {
    const [cs, s, l] = await Promise.all([loadCourses(student.id), loadSchedule(student.id), supabase.from("lessons").select("*").order("created_at")]);
    setMine(cs); if (cs.length && !cs.includes(course)) pickCourse(cs[0]);
    setSch(s); setLessons(((l.data ?? []) as Lesson[]).filter((x) => cs.includes((x.course ?? "ielts") as CourseId)));
    const up = s.sessions.filter((x) => new Date(x.starts_at).getTime() > Date.now());
    if (up.length) {
      const seen: Record<number, string> = {};
      for (const x of up) { const d = new Date(x.starts_at); const k = (d.getDay() + 6) % 7; if (!(k in seen)) seen[k] = time(x.starts_at); }
      setSlots(seen); setF((v) => ({ ...v, duration: up[0].duration_min || v.duration, meet: sharedRoom(up) }));
    }
    setFromWeek(Math.max(1, currentWeek(student.course_start, student.course_weeks) || 1));
  }
  useEffect(() => { load(); }, [student.id]);

  async function generate() {
    if (!days.length) return toast("Choose at least one class day");
    const start = mondayOf(f.start);
    const future = (sch?.sessions ?? []).filter((s) => s.week != null && new Date(s.starts_at).getTime() > Date.now());
    if (future.length && !confirm(`Replace ${future.length} planned future classes with a new plan? Attached lessons stay open for the student.`)) return;
    setBusy(true);
    if (future.length) await supabase.from("class_sessions").delete().in("id", future.map((s) => s.id));
    const rows = [];
    for (let w = 1; w <= f.weeks; w++) {
      for (const [di, d] of days.entries()) {
        const at = new Date(`${start}T${slots[d] || "18:00"}`);
        at.setDate(at.getDate() + (w - 1) * 7 + d);
        if (at.getTime() < Date.now()) continue;
        const section = typeAt(di);
        rows.push({ student_id: student.id, starts_at: at.toISOString(), duration_min: f.duration, meet_url: f.meet.trim(), section, week: w, auto_link: true });
      }
    }
    const { error } = await supabase.from("class_sessions").insert(rows);
    if (!error) await supabase.from("profiles").update({ course_weeks: f.weeks, course_start: start }).eq("id", student.id);
    setBusy(false);
    if (error) return toast(error.message);
    toast(`${rows.length} classes planned over ${f.weeks} weeks`);
    try {
      const fresh = await supabase.from("class_sessions").select("*").eq("student_id", student.id);
      await applyProgram({ ...student, course_weeks: f.weeks, course_start: start }, (fresh.data ?? []) as ClassSession[], course);
    } catch { /* programme may be empty — fine */ }
    setSetup(false); onChanged(); load();
  }

  /** New days/times for future classes, keeping each class's lesson, type and recording. */
  async function reschedule() {
    if (!days.length) return toast("Choose at least one class day");
    if (!student.course_start || !sch) return;
    setBusy(true);
    const start = mondayOf(student.course_start);
    let moved = 0, added = 0, removed = 0;
    for (let w = fromWeek; w <= weeks; w++) {
      const mine = sch.sessions.filter((x) => x.week === w && !x.completed && new Date(x.starts_at).getTime() > Date.now()).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
      const want = days.map((d, di) => { const at = new Date(`${start}T${slots[d] || "18:00"}`); at.setDate(at.getDate() + (w - 1) * 7 + d); return { at, di }; })
        .filter((x) => x.at.getTime() > Date.now());
      for (let i = 0; i < Math.max(mine.length, want.length); i++) {
        const s0 = mine[i], at = want[i]?.at, di = want[i]?.di ?? i;
        if (s0 && at) {
          if (+new Date(s0.starts_at) !== +at || s0.duration_min !== f.duration) {
            const { error } = await supabase.from("class_sessions").update({ starts_at: at.toISOString(), duration_min: f.duration }).eq("id", s0.id);
            if (error) { setBusy(false); return toast(error.message); }
            moved++;
          }
        } else if (at) {
          const { error } = await supabase.from("class_sessions").insert({ student_id: student.id, starts_at: at.toISOString(), duration_min: f.duration, meet_url: f.meet.trim(), section: typeAt(di), week: w, auto_link: true });
          if (error) { setBusy(false); return toast(error.message); }
          added++;
        } else if (s0) {
          await supabase.from("class_sessions").delete().eq("id", s0.id);
          removed++;
        }
      }
    }
    setBusy(false);
    toast([moved && `${moved} moved`, added && `${added} added`, removed && `${removed} removed`].filter(Boolean).join(", ") || "Nothing to change");
    setTimes(false); onChanged(); load();
  }

  const typePicker = (
    <div className="f" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>Class types in a week</span>
      <span className="hint">The 1st class of every week gets the first type, the 2nd the second, the 3rd the third. With 2 classes a week only the first two are used.</span>
      <div className="grid g3">
        {order.map((t, i) => (
          <label className="f" key={i}>{["1st", "2nd", "3rd"][i]} class
            <select className="input" value={t} onChange={(e) => setType(i, e.target.value as Section)}>{SECTIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
        ))}
      </div>
    </div>
  );

  /** Re-type future classes that have no hand-picked lesson, by their order inside the week. */
  async function applyTypes() {
    if (!sch) return;
    setBusy(true);
    let changed = 0;
    const weeksSet = [...new Set(sch.sessions.filter((x) => x.week != null).map((x) => x.week as number))];
    for (const w of weeksSet) {
      const all = sch.sessions.filter((x) => x.week === w).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
      for (const [i, x] of all.entries()) {
        if (x.completed || x.lesson_id || typeAt(i) === x.section) continue;
        if (new Date(x.starts_at).getTime() < Date.now() - 86400000) continue;
        const { error } = await supabase.from("class_sessions").update({ section: typeAt(i) }).eq("id", x.id);
        if (error) { setBusy(false); return toast(error.message); }
        changed++;
      }
    }
    setBusy(false);
    toast(changed ? `${changed} classes re-typed` : "Nothing to change");
    onChanged(); load();
  }

  const slotPicker = (
    <div className="f" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>Class days and times</span>
      <span className="hint">Tick a day, then set its time. Each day can have its own time.</span>
      {DOW.map((d, i) => (
        <div key={d} className="slot-row">
          <label className={`check ${i in slots ? "on" : ""}`}>
            <input type="checkbox" checked={i in slots} onChange={() => { const n = { ...slots }; if (i in n) delete n[i]; else n[i] = slots[days[days.length - 1]] ?? "18:00"; setSlots(n); }} /> {d}
          </label>
          {i in slots && <input className="input" type="time" aria-label={`${d} time`} value={slots[i]} onChange={(e) => setSlots({ ...slots, [i]: e.target.value })} />}
        </div>
      ))}
    </div>
  );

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
          <p className="muted small" style={{ marginBottom: 16 }}>Each week\u2019s classes follow the order you set below. Listening and Reading are self-study — you add them to each week below.</p>
          <div className="grid g3">
            <label className="f">Programme
              <select className="input" value={course} onChange={(e) => pickCourse(e.target.value as CourseId)}>{mine.map((c) => <option key={c} value={c}>{courseTitle(c)}</option>)}</select></label>
            <label className="f">Number of weeks<input className="input" type="number" min={1} max={52} value={f.weeks} onChange={(e) => setF({ ...f, weeks: Math.max(1, Math.min(52, +e.target.value || 1)) })} /></label>
            <label className="f">Starts (week of)<input className="input" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label>
          </div>
          <div style={{ marginTop: 16 }}>{slotPicker}</div>
          {course === "ielts" ? <div style={{ marginTop: 16 }}>{typePicker}</div> : <p className="hint" style={{ marginTop: 16 }}>The classes follow the programme: the 1st class of a week is its 1st lesson, the 2nd class its 2nd. With 2 classes a week the practice lesson is left out.</p>}
          <div className="grid g3" style={{ marginTop: 16 }}>
            <label className="f">Length
              <select className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: +e.target.value })}>{[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
            <label className="f">Google Meet link<span className="hint">Leave empty to use the student’s permanent link</span>
              <input className="input" placeholder="https://meet.google.com/…" value={f.meet} onChange={(e) => setF({ ...f, meet: e.target.value })} /></label>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <button className="btn fill" disabled={busy} onClick={generate}>{busy ? "Planning…" : `Plan ${f.weeks} weeks · ${f.weeks * days.length} classes`}</button>
            {weeks > 0 && <button className="btn quiet" onClick={() => setSetup(false)}>Cancel</button>}
          </div>
        </div>
      ) : (
        <div className="row between">
          {mine.length > 1 && <select className="input sm" style={{ width: "auto" }} aria-label="Programme" value={course} onChange={(e) => pickCourse(e.target.value as CourseId)}>{mine.map((c) => <option key={c} value={c}>{courseTitle(c)}</option>)}</select>}
          <button className="btn fill sm" onClick={async () => {
            try { const n = await applyProgram(student, sch?.sessions ?? [], course); toast(`Programme opened: ${n} lessons placed into weeks`); load(); onChanged(); }
            catch (e: any) { toast(e.message); }
          }}>Open the weekly programme to this student</button>
          <p className="muted">{weeks} weeks from {shortDate(`${student.course_start}T00:00`)} · now in week {cw}. Single classes can be changed in the Schedule tab or the <Link to="/calendar">Calendar</Link>.</p>
          <div className="row"><button className="btn sm" onClick={() => setTimes(!times)}>{Icon.edit} Change class times</button>
          {course === "ielts" && <button className="btn sm" onClick={() => setTypesOpen(!typesOpen)}>Class types</button>}
          <button className="btn quiet sm" onClick={() => setSetup(true)}>Rebuild plan</button></div>
        </div>
      )}
      {!setup && typesOpen && (
        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Class types</h3>
          <p className="muted small" style={{ marginBottom: 16 }}>Applies to upcoming classes that don\u2019t have a lesson picked by hand. Done classes don\u2019t change.</p>
          {typePicker}
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn fill" disabled={busy} onClick={async () => { await applyTypes(); setTypesOpen(false); }}>{busy ? "Applying…" : "Apply to upcoming classes"}</button>
            <button className="btn quiet" onClick={() => setTypesOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
      {!setup && times && (
        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Change class days and times</h3>
          <p className="muted small" style={{ marginBottom: 16 }}>Future classes move to the new days and times. Each keeps its lesson, type and recording; done classes stay where they were.</p>
          {slotPicker}
          <div className="grid g3" style={{ marginTop: 16 }}>
            <label className="f">From week<select className="input" value={fromWeek} onChange={(e) => setFromWeek(+e.target.value)}>
              {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Week {w}</option>)}</select></label>
            <label className="f">Length
              <select className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: +e.target.value })}>{[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <button className={`btn fill ${busy ? "working" : ""}`} disabled={busy} onClick={reschedule}>{busy ? "Moving…" : `Apply from week ${fromWeek}`}</button>
            <button className="btn quiet" onClick={() => setTimes(false)}>Cancel</button>
          </div>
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
