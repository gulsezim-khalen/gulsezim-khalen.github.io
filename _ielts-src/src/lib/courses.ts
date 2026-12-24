import { supabase } from "./supabase";

export const COURSES = [
  { id: "ielts", name: "IELTS", short: "IELTS", level: "", weeks: 13 },
  { id: "ge-elementary", name: "Elementary", short: "Elementary", level: "A1–A2", weeks: 20 },
  { id: "ge-pre-intermediate", name: "Pre-Intermediate", short: "Pre-Int", level: "A2–B1", weeks: 20 },
  { id: "ge-intermediate", name: "Intermediate", short: "Intermediate", level: "B1–B1+", weeks: 20 },
  { id: "ge-upper-intermediate", name: "Upper-Intermediate", short: "Upper-Int", level: "B2", weeks: 20 },
] as const;
export type CourseId = (typeof COURSES)[number]["id"];
export const courseOf = (id?: string | null) => COURSES.find((c) => c.id === id) ?? COURSES[0];
/** "IELTS" or "General English · Elementary" */
export const courseTitle = (id?: string | null) => { const c = courseOf(id); return c.id === "ielts" ? "IELTS" : `General English · ${c.name}`; };

export async function loadCourses(studentId: string): Promise<CourseId[]> {
  const { data } = await supabase.from("student_courses").select("course").eq("student_id", studentId);
  const have = new Set((data ?? []).map((x: any) => x.course));
  return COURSES.filter((c) => have.has(c.id)).map((c) => c.id);
}

/** The course the teacher looked at last, so that Lessons and Programme open on the same one. */
export const lastCourse = (): CourseId => { try { return courseOf(localStorage.getItem("course-tab")).id; } catch { return "ielts"; } };
export const rememberCourse = (id: CourseId) => { try { localStorage.setItem("course-tab", id); } catch { /* private mode */ } };
