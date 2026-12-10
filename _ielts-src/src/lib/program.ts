import { supabase } from "./supabase";
import type { ClassSession, Profile } from "./types";
import { weekRange } from "./sessions";

export interface ProgramWeek { week: number; lesson_id: string; position: number }

export async function loadProgram(): Promise<ProgramWeek[]> {
  const { data } = await supabase.from("program_weeks").select("*").order("week").order("position");
  return (data ?? []) as ProgramWeek[];
}

/** Open the course programme to a student: each week's lessons get that week and a due date
 *  (the first class of the week, or the end of the week if there is no class). */
export async function applyProgram(student: Profile, sessions: ClassSession[]) {
  if (!student.course_weeks || !student.course_start) throw new Error("Set up the course plan first");
  const prog = (await loadProgram()).filter((p) => p.week <= student.course_weeks!);
  if (!prog.length) throw new Error("The programme is empty — add lessons on the Programme page");
  const rows = prog.map((p) => {
    const first = sessions.filter((s) => s.week === p.week).sort((a, b) => +new Date(a.starts_at) - +new Date(b.starts_at))[0];
    const due = first ? first.starts_at : weekRange(student.course_start!, p.week).end.toISOString();
    return { student_id: student.id, lesson_id: p.lesson_id, week: p.week, due_at: due };
  });
  const { error } = await supabase.from("lesson_access").upsert(rows, { onConflict: "student_id,lesson_id" });
  if (error) throw error;
  const ids = [...new Set(prog.map((p) => p.lesson_id))];
  const { data: lm } = await supabase.from("lesson_materials").select("material_id").in("lesson_id", ids);
  if (lm?.length) await supabase.from("material_access").upsert(
    [...new Set(lm.map((m: any) => m.material_id))].map((material_id) => ({ student_id: student.id, material_id })), { ignoreDuplicates: true });
  return rows.length;
}
