import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "./supabase";
import { COURSES, courseOf, type CourseId } from "./courses";

/** The studio has two separate parts. Schedule, homework and checking are shared and belong to neither. */
export type Space = "ielts" | "ge";
export const GE_COURSES = COURSES.filter((c) => c.id !== "ielts");
export const spaceOf = (course?: string | null): Space => (courseOf(course).id === "ielts" ? "ielts" : "ge");
export const spacesOf = (courses: CourseId[] = []): Space[] => [...new Set(courses.map(spaceOf))];
export const base = (s: Space | null) => (s === "ge" ? "/ge" : "");

/* A lesson or a student has no part in its address, so its page says which one it is. */
let entity: Space | null = null;
const subs = new Set<() => void>();
const setEntity = (s: Space | null) => { if (s === entity) return; entity = s; subs.forEach((f) => f()); };
export function useEntitySpace(s: Space | null) {
  useEffect(() => { setEntity(s); return () => setEntity(null); }, [s]);
}
/** The part that is open now; null on shared pages. */
export function useSpace(): Space | null {
  const { pathname } = useLocation();
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((x) => x + 1); subs.add(f); f(); return () => { subs.delete(f); }; }, []);
  if (/^\/ge(\/|$)/.test(pathname)) return "ge";
  if (/^\/(students|lessons|program|library|mocks|section)\/?$/.test(pathname)) return "ielts";
  return entity;
}

/* The last level opened in General English */
export const lastLevel = (): CourseId => { try { const c = courseOf(localStorage.getItem("ge-level")).id; return c === "ielts" ? "ge-elementary" : c; } catch { return "ge-elementary"; } };
export const rememberLevel = (id: CourseId) => { try { localStorage.setItem("ge-level", id); } catch { /* private mode */ } };

/** Who studies what, for the shared pages. */
export function useStudentCourses(): Record<string, CourseId[]> {
  const [m, setM] = useState<Record<string, CourseId[]>>({});
  useEffect(() => {
    supabase.from("student_courses").select("student_id, course").then(({ data }) => {
      const by: Record<string, CourseId[]> = {};
      (data ?? []).forEach((x: any) => (by[x.student_id] ??= []).push(x.course)); setM(by);
    });
  }, []);
  return m;
}
/** Courses of one thing on a shared page: the lesson's own course, or else everything the student studies. */
export const coursesFor = (student: CourseId[] = [], lessonCourse?: string | null): CourseId[] => (lessonCourse ? [courseOf(lessonCourse).id] : student);
export type SpaceFilter = "all" | Space;
export const inSpace = (f: SpaceFilter, courses: CourseId[]) => f === "all" || spacesOf(courses).includes(f);
