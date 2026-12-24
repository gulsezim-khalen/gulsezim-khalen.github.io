import { supabase } from "./supabase";
import type { ClassSession, Profile } from "./types";
import { weekRange } from "./sessions";
import type { CourseId } from "./courses";

export interface ProgramWeek { week: number; lesson_id: string; position: number }

export async function loadProgram(course: CourseId): Promise<ProgramWeek[]> {
  const { data } = await supabase.from("program_weeks").select("*").eq("course", course).order("week").order("position");
  return (data ?? []) as ProgramWeek[];
}

/** Open the course programme to a student: each week's lessons get that week and a due date
 *  (the first class of the week, or the end of the week if there is no class). */
export async function applyProgram(student: Profile, sessions: ClassSession[], course: CourseId) {
  if (!student.course_weeks || !student.course_start) throw new Error("Set up the course plan first");
  const prog = (await loadProgram(course)).filter((p) => p.week <= student.course_weeks!);
  if (!prog.length) throw new Error("The programme is empty — add lessons on the Programme page");
  if (course !== "ielts") return applyByOrder(student, sessions, prog);
  const rows = prog.map((p) => {
    const first = sessions.filter((s) => s.week === p.week).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at))[0];
    const due = first ? first.starts_at : weekRange(student.course_start!, p.week).end.toISOString();
    return { student_id: student.id, lesson_id: p.lesson_id, week: p.week, due_at: due };
  });
  const { error } = await supabase.from("lesson_access").upsert(rows, { onConflict: "student_id,lesson_id" });
  if (error) throw error;
  await openFiles(student.id, [...new Set(prog.map((p) => p.lesson_id))]);
  return rows.length;
}

async function openFiles(studentId: string, ids: string[]) {
  const { data: lm } = await supabase.from("lesson_materials").select("material_id").in("lesson_id", ids);
  if (lm?.length) await supabase.from("material_access").upsert(
    [...new Set(lm.map((m: any) => m.material_id))].map((material_id) => ({ student_id: studentId, material_id })), { ignoreDuplicates: true });
}

/** General English: the 1st class of a week is the 1st lesson of that week, the 2nd class the 2nd lesson, and so on.
 *  With two classes a week the third (practice) lesson is left out. Lessons picked by hand are not touched. */
async function applyByOrder(student: Profile, sessions: ClassSession[], prog: ProgramWeek[]) {
  const inWeek = (w: number) => sessions.filter((s) => s.week === w).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at));
  const perWeek = Math.max(0, ...prog.map((p) => inWeek(p.week).length));
  const rows: { student_id: string; lesson_id: string; week: number; due_at: string }[] = [];
  const links: { s: ClassSession; lesson_id: string }[] = [];
  for (const w of [...new Set(prog.map((p) => p.week))]) {
    const classes = inWeek(w);
    prog.filter((p) => p.week === w).sort((a, b) => a.position - b.position).slice(0, perWeek || undefined).forEach((p, i) => {
      const s = classes[i];
      rows.push({ student_id: student.id, lesson_id: p.lesson_id, week: w, due_at: s ? s.starts_at : weekRange(student.course_start!, w).end.toISOString() });
      if (s && !s.completed && +new Date(s.starts_at) > Date.now() && (s.auto_link || !s.lesson_id)) links.push({ s, lesson_id: p.lesson_id });
    });
  }
  const { error } = await supabase.from("lesson_access").upsert(rows, { onConflict: "student_id,lesson_id" });
  if (error) throw error;
  const { data: ls } = await supabase.from("lessons").select("id,section").in("id", links.map((l) => l.lesson_id));
  const section = new Map((ls ?? []).map((l: any) => [l.id, l.section]));
  for (const { s, lesson_id } of links) {
    const { error: e } = await supabase.from("class_sessions").update({ lesson_id, section: section.get(lesson_id) ?? s.section, auto_link: true }).eq("id", s.id);
    if (e) throw e;
  }
  await openFiles(student.id, rows.map((r) => r.lesson_id));
  return rows.length;
}
