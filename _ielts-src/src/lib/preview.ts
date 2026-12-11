import { supabase, callAdmin } from "./supabase";

/** Where the teacher's own session waits while they look at the platform as a student. */
const KEY = "julie-preview-return";

/** Switch to the teacher's "Student preview" account (every lesson and material open). */
export async function startPreview(reset = false) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Not signed in");
  const { token_hash } = await callAdmin<{ token_hash: string }>("preview", reset ? { reset: true } : {});
  localStorage.setItem(KEY, JSON.stringify({ access_token: data.session.access_token, refresh_token: data.session.refresh_token }));
  const { error } = await supabase.auth.verifyOtp({ token_hash, type: "email" });
  if (error) { localStorage.removeItem(KEY); throw error; }
  location.hash = "#/";
}

/** Go back to the teacher account. */
export async function endPreview() {
  const raw = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  if (raw) {
    const { error } = await supabase.auth.setSession(JSON.parse(raw));
    if (!error) { location.hash = "#/"; return; }
  }
  await supabase.auth.signOut({ scope: "local" }); // teacher session expired: sign in again
  location.hash = "#/";
}

/** Start the preview again with no progress (needs the teacher account for a moment). */
export async function resetPreview() {
  const raw = localStorage.getItem(KEY);
  if (!raw) throw new Error("Open the preview from the teacher account first");
  localStorage.removeItem(KEY);
  const { error } = await supabase.auth.setSession(JSON.parse(raw));
  if (error) throw error;
  await startPreview(true);
}
