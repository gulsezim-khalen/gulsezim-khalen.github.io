import { supabase } from "./supabase";
import type { ClassSession, LessonAccess } from "./types";

export async function loadSessions(studentId?: string): Promise<ClassSession[]> {
  let q = supabase.from("class_sessions").select("*").order("starts_at");
  if (studentId) q = q.eq("student_id", studentId);
  const { data } = await q;
  return (data ?? []) as ClassSession[];
}

export async function loadAccess(studentId: string): Promise<LessonAccess[]> {
  const { data } = await supabase.from("lesson_access").select("student_id,lesson_id,week,due_at,completed").eq("student_id", studentId);
  return (data ?? []) as LessonAccess[];
}

export interface Schedule { sessions: ClassSession[]; access: LessonAccess[] }
export async function loadSchedule(studentId: string): Promise<Schedule> {
  const [sessions, access] = await Promise.all([loadSessions(studentId), loadAccess(studentId)]);
  return { sessions, access };
}

export const sessionEnd = (s: ClassSession) => new Date(s.starts_at).getTime() + (s.duration_min || 60) * 60000;

/** The class a lesson's homework is due for: the next upcoming session with it, else the last past one. */
export function sessionForLesson(lessonId: string, sessions: ClassSession[]): ClassSession | null {
  const mine = sessions.filter((s) => s.lesson_id === lessonId);
  const now = Date.now();
  return mine.find((s) => sessionEnd(s) > now) ?? mine[mine.length - 1] ?? null;
}

/** Deadline of a lesson for a student: its class, or the self-study due date set in the course plan. */
export function dueFor(lessonId: string, sch: Schedule): string | null {
  return sessionForLesson(lessonId, sch.sessions)?.starts_at ?? sch.access.find((a) => a.lesson_id === lessonId)?.due_at ?? null;
}

export function weekOf(lessonId: string, sch: Schedule): number | null {
  return sch.access.find((a) => a.lesson_id === lessonId)?.week ?? sch.sessions.find((s) => s.lesson_id === lessonId)?.week ?? null;
}

export function nextSession(sessions: ClassSession[]) {
  const now = Date.now();
  return sessions.find((s) => sessionEnd(s) > now) ?? null;
}

/** Monday-based week ranges of a course. */
export function weekRange(courseStart: string, week: number) {
  const start = new Date(`${courseStart}T00:00`);
  start.setDate(start.getDate() + (week - 1) * 7);
  const end = new Date(start); end.setDate(end.getDate() + 7); end.setMinutes(end.getMinutes() - 1);
  return { start, end };
}

export function currentWeek(courseStart: string | null, weeks: number | null) {
  if (!courseStart || !weeks) return 1;
  const w = Math.floor((Date.now() - new Date(`${courseStart}T00:00`).getTime()) / (7 * 864e5)) + 1;
  return Math.min(Math.max(w, 1), weeks);
}

export const shortDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
