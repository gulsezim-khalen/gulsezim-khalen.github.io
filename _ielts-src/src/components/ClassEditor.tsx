import { useState } from "react";
import { supabase } from "../lib/supabase";
import { SECTIONS, type ClassSession, type Lesson, type Profile, type Section } from "../lib/types";
import { HoldButton, Icon, Modal, useToast } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Which course week a date falls in (1-based), or null outside the course. */
export function weekForDate(student: Profile, at: Date): number | null {
  if (!student.course_start || !student.course_weeks) return null;
  const start = new Date(`${student.course_start}T00:00`);
  const w = Math.floor((at.getTime() - start.getTime()) / (7 * 864e5)) + 1;
  return w >= 1 && w <= student.course_weeks ? w : null;
}

/** Add, move or delete one class for one student. */
export default function ClassEditor({ student, session, defaultDate, lessons, onClose, onSaved }: {
  student: Profile; session?: ClassSession | null; defaultDate?: Date; lessons: Lesson[];
  onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const start = session ? new Date(session.starts_at) : defaultDate ?? new Date();
  const [f, setF] = useState({
    date: ymd(start), time: session ? hm(start) : "18:00", duration: session?.duration_min ?? 60,
    section: (session?.section ?? "Writing") as Section, lesson: session?.lesson_id ?? (session && !session.auto_link ? "" : "auto"),
    meet: session?.meet_url ?? "", note: session?.note ?? "",
  });
  const [busy, setBusy] = useState(false);
  const at = new Date(`${f.date}T${f.time || "00:00"}`);
  const valid = !!f.date && !!f.time && !isNaN(at.getTime());
  const week = valid ? weekForDate(student, at) : null;

  async function save() {
    if (!valid) return toast("Choose a date and a time");
    setBusy(true);
    const row = {
      starts_at: at.toISOString(), duration_min: f.duration, section: f.section, meet_url: f.meet.trim(), note: f.note.trim(),
      lesson_id: f.lesson && f.lesson !== "auto" ? f.lesson : null, auto_link: f.lesson === "auto", week,
    };
    const { error } = session
      ? await supabase.from("class_sessions").update(row).eq("id", session.id)
      : await supabase.from("class_sessions").insert({ ...row, student_id: student.id });
    setBusy(false);
    if (error) return toast(error.message);
    toast(session ? "Class updated" : "Class added");
    onSaved(); onClose();
  }
  async function remove() {
    if (!session) return;
    const { error } = await supabase.from("class_sessions").delete().eq("id", session.id);
    if (error) return toast(error.message);
    toast("Class deleted — its lesson stays open"); onSaved(); onClose();
  }

  const options = lessons.filter((l) => l.section === f.section);
  return (
    <Modal title={session ? "Edit class" : "Add a class"} onClose={onClose}
      foot={<>
        {session && <HoldButton className="far-from-save" title="Hold to delete this class (the lesson stays open)" onConfirm={remove}>{Icon.trash} Hold to delete</HoldButton>}
        <button className="btn quiet" onClick={onClose}>Cancel</button>
        <button className={`btn fill ${busy ? "working" : ""}`} disabled={busy} onClick={save}>{session ? "Save class" : "Add class"}</button>
      </>}>
      <div className="stack">
        <div className="grid g3">
          <label className="f">Date<input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label className="f">Time<input className="input" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
          <label className="f">Length
            <select className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: +e.target.value })}>{[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {valid ? <>{at.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · {week ? `week ${week} of the course` : "outside the course weeks"}</> : "Choose a date and a time"}
        </p>
        <div className="grid g2">
          <label className="f">Type
            <select className="input" value={f.section} onChange={(e) => setF({ ...f, section: e.target.value as Section, lesson: "auto" })}>{SECTIONS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="f">Lesson
            <select className="input" value={f.lesson} onChange={(e) => setF({ ...f, lesson: e.target.value })}>
              <option value="auto">Auto — next {f.section} lesson</option>
              <option value="">No lesson</option>
              {options.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select></label>
        </div>
        <label className="f">Google Meet link<span className="hint">Leave empty to use the student’s permanent link</span>
          <input className="input" placeholder="https://meet.google.com/abc-defg-hij" value={f.meet} onChange={(e) => setF({ ...f, meet: e.target.value })} /></label>
        <label className="f">Note<span className="hint">Optional, the student sees it</span>
          <input className="input" placeholder="Bring your essay draft" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      </div>
    </Modal>
  );
}
