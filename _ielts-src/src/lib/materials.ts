import { supabase } from "./supabase";
import { kindFromName, type Material } from "./types";

export async function uploadMaterial(file: File, folder = "", course = "ielts"): Promise<Material> {
  const safe = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${crypto.randomUUID()}/${safe}`;
  const up = await supabase.storage.from("materials").upload(path, file, { contentType: file.type || undefined });
  if (up.error) throw up.error;
  const { data, error } = await supabase.from("materials").insert({
    name: file.name, kind: kindFromName(file.name, file.type), storage_path: path, size: file.size, mime: file.type, folder, course,
  }).select().single();
  if (error) throw error;
  return data as Material;
}

export async function addLink(name: string, url: string, folder = "", course = "ielts"): Promise<Material> {
  const { data, error } = await supabase.from("materials").insert({ name: name || url, kind: "url", url, folder, course }).select().single();
  if (error) throw error;
  return data as Material;
}

export async function deleteMaterial(m: Material) {
  if (m.storage_path) await supabase.storage.from("materials").remove([m.storage_path]);
  const { error } = await supabase.from("materials").delete().eq("id", m.id);
  if (error) throw error;
}

export const fmtSize = (n: number | null) =>
  !n ? "" : n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
