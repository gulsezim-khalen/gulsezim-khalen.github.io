import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Lesson } from "../lib/types";

const ORDER = ["Vocabulary", "Grammar", "Writing", "Speaking", "Reading", "Listening", "Practice"];
type L = Pick<Lesson, "id" | "title" | "section" | "position">;

/** The lessons in the order they are done: a student's own weeks, or the weekly programme for the teacher. */
async function lessonOrder(studentId: string | null, lessonId: string): Promise<L[]> {
  const { data: ls } = await supabase.from("lessons").select("id,title,section,position,course");
  // previous and next stay inside the same course
  const course = (ls ?? []).find((l: any) => l.id === lessonId)?.course;
  const byId = new Map(((ls ?? []) as (L & { course: string })[]).filter((l) => l.course === course).map((l) => [l.id, l as L]));
  const rank = (l: L) => ORDER.indexOf(l.section) * 1000 + l.position;
  let rows: { id: string; week: number | null; pos: number }[];
  if (studentId) {
    const { data } = await supabase.from("lesson_access").select("lesson_id, week").eq("student_id", studentId);
    rows = (data ?? []).filter((a: any) => byId.has(a.lesson_id)).map((a: any) => ({ id: a.lesson_id, week: a.week, pos: rank(byId.get(a.lesson_id)!) }));
  } else {
    const { data } = await supabase.from("program_weeks").select("lesson_id, week, position");
    const inProg = new Set((data ?? []).map((p: any) => p.lesson_id));
    rows = (data ?? []).filter((p: any) => byId.has(p.lesson_id)).map((p: any) => ({ id: p.lesson_id, week: p.week, pos: p.position }));
    for (const l of byId.values()) if (!inProg.has(l.id)) rows.push({ id: l.id, week: null, pos: rank(l) });
  }
  rows.sort((a, b) => (a.week ?? 999) - (b.week ?? 999) || a.pos - b.pos);
  return rows.map((r) => byId.get(r.id)!);
}

export default function LessonNav({ lessonId, top, studentId, studentName }: { lessonId: string; top?: boolean; studentId?: string | null; studentName?: string }) {
  const { profile, isAdmin } = useAuth();
  const [list, setList] = useState<L[] | null>(null);
  // a teacher looking at a student's work moves through that student's lessons and goes back to the student
  const forStudent = isAdmin && studentId ? studentId : null;
  useEffect(() => { if (profile) lessonOrder(forStudent ?? (isAdmin ? null : profile.id), lessonId).then(setList); }, [profile?.id, isAdmin, forStudent, lessonId]);
  const back = forStudent ? { to: `/students/${forStudent}`, label: studentName || "The student" }
    : isAdmin ? { to: "/program", label: "Weekly programme" } : { to: "/course", label: "My course" };
  const href = (id: string) => forStudent ? `/lessons/${id}?student=${forStudent}` : `/lessons/${id}`;
  if (top) return <Link to={back.to} className="lesson-back">← {back.label}</Link>;
  if (!list) return null;
  const i = list.findIndex((l) => l.id === lessonId);
  const prev = i > 0 ? list[i - 1] : null;
  const next = i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  return (
    <nav className="lesson-nav">
      {prev ? <Link to={href(prev.id)} className="ln prev"><span>← Previous lesson</span><b>{prev.title}</b></Link> : <span />}
      <Link to={back.to} className="ln mid"><span>Back to</span><b>{back.label}</b></Link>
      {next ? <Link to={href(next.id)} className="ln next"><span>Next lesson →</span><b>{next.title}</b></Link> : <span />}
    </nav>
  );
}
