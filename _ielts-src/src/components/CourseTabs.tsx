import { COURSES, rememberCourse, type CourseId } from "../lib/courses";

/** Course switch for the teacher: IELTS and the four General English levels. */
export function CourseTabs({ value, onChange }: { value: CourseId; onChange: (c: CourseId) => void }) {
  return (
    <div className="tabs course-tabs" role="tablist" aria-label="Course">
      {COURSES.map((c) => (
        <button key={c.id} role="tab" aria-selected={value === c.id} className={value === c.id ? "on" : ""} title={c.level ? `General English, ${c.level}` : "IELTS"}
          onClick={() => { rememberCourse(c.id); onChange(c.id); }}>{c.name}</button>
      ))}
    </div>
  );
}

/** Tick the courses a student may open. */
export function CoursePicker({ value, onToggle }: { value: CourseId[]; onToggle: (c: CourseId, on: boolean) => void }) {
  return (
    <div className="row course-pick" style={{ gap: 6, flexWrap: "wrap" }}>
      {COURSES.map((c) => { const on = value.includes(c.id); return (
        <button key={c.id} type="button" aria-pressed={on} className={`chip ${on ? "on" : ""}`} onClick={() => onToggle(c.id, !on)}>{on ? "✓ " : ""}{c.name}{c.level && <small className="muted"> {c.level}</small>}</button>
      ); })}
    </div>
  );
}
