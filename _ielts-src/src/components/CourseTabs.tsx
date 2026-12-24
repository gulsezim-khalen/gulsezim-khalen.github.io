import { COURSES, courseOf, type CourseId } from "../lib/courses";
import { GE_COURSES, rememberLevel, spaceOf, type SpaceFilter } from "../lib/space";

/** Level switch inside General English. */
export function LevelTabs({ value, onChange }: { value: CourseId; onChange: (c: CourseId) => void }) {
  return (
    <div className="tabs course-tabs" role="tablist" aria-label="Level">
      {GE_COURSES.map((c) => (
        <button key={c.id} role="tab" aria-selected={value === c.id} className={value === c.id ? "on" : ""} title={c.level}
          onClick={() => { rememberLevel(c.id); onChange(c.id); }}>{c.name}</button>
      ))}
    </div>
  );
}

/** "IELTS" in plum, a General English level in teal: the same two colours everywhere. */
export function CourseBadge({ courses }: { courses: CourseId[] }) {
  return <>{courses.map((c) => <span key={c} className={`cbadge ${spaceOf(c)}`} title={c === "ielts" ? "IELTS" : `General English, ${courseOf(c).name}`}>{c === "ielts" ? "IELTS" : `GE ${courseOf(c).name}`}</span>)}</>;
}

/** Shared pages show both parts together; this narrows them to one. */
export function SpaceTabs({ value, onChange }: { value: SpaceFilter; onChange: (v: SpaceFilter) => void }) {
  return (
    <div className="space-tabs" role="tablist" aria-label="Course">
      {([["all", "Everyone"], ["ielts", "IELTS"], ["ge", "General English"]] as const).map(([v, t]) => (
        <button key={v} role="tab" aria-selected={value === v} className={`${v} ${value === v ? "on" : ""}`} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}

/** Tick the courses a student may open. */
export function CoursePicker({ value, onToggle }: { value: CourseId[]; onToggle: (c: CourseId, on: boolean) => void }) {
  const chip = (id: CourseId) => { const c = courseOf(id), on = value.includes(id); return (
    <button key={id} type="button" aria-pressed={on} className={`chip ${spaceOf(id)} ${on ? "on" : ""}`} onClick={() => onToggle(id, !on)}>{on ? "✓ " : ""}{c.name}{c.level && <small> {c.level}</small>}</button>
  ); };
  return (
    <div className="course-pick">
      {chip("ielts")}
      <span className="cp-group"><i>General English</i>{COURSES.filter((c) => c.id !== "ielts").map((c) => chip(c.id))}</span>
    </div>
  );
}
