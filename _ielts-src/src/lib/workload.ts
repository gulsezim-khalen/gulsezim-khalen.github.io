import type { Task } from "./types";

/** Rough homework time for a lesson, so the student sees the effort up front (like a price before checkout). */
export function taskMinutes(t: Task) {
  switch (t.kind) {
    case "writing": return (t.min_words ?? 0) >= 250 ? 40 : (t.min_words ?? 0) >= 150 ? 20 : 25;
    case "score": return t.skill === "listening" ? 40 : 60;
    case "questions": return Math.max(10, (t.questions?.length ?? 0) * 4);
    case "vocab": return 15;
    case "quiz": return 10;
    default: return 10;
  }
}
export function workload(tasks: Task[]) {
  const min = tasks.reduce((s, t) => s + taskMinutes(t), 0);
  if (!tasks.length) return "";
  const time = min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`;
  return `≈ ${time} · ${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
}
