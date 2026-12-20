import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_DOMAIN } from "../config";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "julie-ielts-auth" },
});

export const toLoginEmail = (login: string) =>
  login.includes("@") ? login.trim().toLowerCase() : `${login.trim().toLowerCase()}@${LOGIN_DOMAIN}`;

export async function callAdmin<T = any>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data: s } = await supabase.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/admin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${s.session?.access_token ?? SUPABASE_KEY}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error || `Request failed (${res.status})`);
  return json as T;
}

export async function signedUrl(path: string, seconds = 3600, download?: string) {
  const { data, error } = await supabase.storage.from("materials").createSignedUrl(path, seconds, download ? { download } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

export function toB64(u: Uint8Array) {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromB64(b: string) {
  const s = atob(b);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}

/** Call an edge function with the signed-in user's token. */
export async function callFn<T = any>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data: s } = await supabase.auth.getSession();
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${s.session?.access_token ?? SUPABASE_KEY}` },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error || `Request failed (${res.status})`);
  return json as T;
}
