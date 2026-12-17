import { supabase } from "./supabase";
import type { Task, TaskAnswer, WritingDoc } from "./types";

export interface StudentWork { answers: TaskAnswer[]; docs: WritingDoc[] }

export async function loadWork(studentId: string): Promise<StudentWork> {
  const [a, d] = await Promise.all([
    supabase.from("task_answers").select("*").eq("student_id", studentId),
    supabase.from("writing_docs").select("id,student_id,task_id,mock_id,title,status,word_count,submitted_at,updated_at").eq("student_id", studentId),
  ]);
  return { answers: (a.data ?? []) as TaskAnswer[], docs: (d.data ?? []) as WritingDoc[] };
}

export function taskDone(t: Task, w: StudentWork) {
  if (t.kind === "writing") return w.docs.some((d) => d.task_id === t.id && d.status !== "draft");
  const a = w.answers.find((x) => x.task_id === t.id);
  if (t.kind === "score") return a?.score != null; // a test result must be entered, a tick is not enough
  return t.kind === "check" || t.kind === "vocab" ? !!a?.done : !!a?.submitted_at; // questions & quiz: submitted
}

export function lessonProgress(tasks: Task[], w: StudentWork) {
  const done = tasks.filter((t) => taskDone(t, w)).length;
  return { done, total: tasks.length };
}
