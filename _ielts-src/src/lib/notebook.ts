import { supabase } from "./supabase";

const pad = (n: number) => String(n).padStart(2, "0");
/** Default notebook name, e.g. "Writing paper 12.12.26". */
export const defaultNotebookTitle = (d = new Date()) => `Writing paper ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;

/** Create a new notebook for a student; optional starting text (the teacher's highlights are removed). Returns its id. */
export async function createNotebook(studentId: string, title?: string, seedHtml?: string) {
  const { data, error } = await supabase.from("writing_docs")
    .insert({ student_id: studentId, task_id: null, title: (title ?? "").trim() || defaultNotebookTitle(), status: "draft" })
    .select("id").single();
  if (error) throw error;
  if (seedHtml) sessionStorage.setItem(`seed:${data.id}`, seedHtml.replace(/<mark[^>]*>/g, "").replace(/<\/mark>/g, ""));
  return data.id as string;
}

export async function renameNotebook(id: string, title: string) {
  const { error } = await supabase.rpc("rename_writing_doc", { p_doc: id, p_title: title });
  if (error) throw error;
}
