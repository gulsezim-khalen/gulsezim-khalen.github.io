import { supabase } from "./supabase";

/** Upload a picture for the writing editor and return its public address (an unguessable path in the student's folder). */
export async function uploadWritingImage(file: File): Promise<string> {
  if (file.size > 8 * 1024 * 1024) throw new Error("The picture is too big (max 8 MB)");
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const path = `${data.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("writing-images").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from("writing-images").getPublicUrl(path).data.publicUrl;
}
