// Admin API for the IELTS platform.
// Actions:
//   setup          – create the first admin account (only works while no admin exists)
//   create_student – admin creates a student account with the student's own email; returns a one-time link
//                    where the student chooses a password (no password ever passes through the teacher)
//   student_link   – a new one-time link for a student (forgot password / first link expired)
//   set_email      – give a student (e.g. an old login-name account) their real email as login
//   link_info / redeem_link – public: show whose link it is / set the password with it
//   set_password   – admin resets a student's password
//   delete_student – admin removes a student
//   create_admin / delete_admin – manage other admin (teacher) accounts
//   preview        – sign-in token for the caller's own "student preview" account (created on first use,
//                    given every lesson and material); { reset: true } starts it again with no progress
import { createClient } from "jsr:@supabase/supabase-js@2";

const LOGIN_DOMAIN = "students.julie-ielts.app"; // usernames become <username>@this-domain
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function callerIsAdmin(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  if (!data?.user) return null;
  const { data: p } = await admin.from("profiles").select("role, is_owner, can_preview").eq("id", data.user.id).single();
  return p?.role === "admin" ? { id: data.user.id, owner: !!p.is_owner, canPreview: !!p.is_owner || !!p.can_preview } : null;
}

const cleanUsername = (u: string) => u.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");

const LINK_DAYS = 7;
const isEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sha256(t: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  return Array.from(d).map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function makeLink(userId: string, purpose: "invite" | "reset", by: string) {
  // older unused links of this person stop working, so only the newest one is valid
  await admin.from("account_links").update({ used_at: new Date().toISOString() }).eq("user_id", userId).is("used_at", null);
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + LINK_DAYS * 864e5).toISOString();
  const { error } = await admin.from("account_links").insert({ user_id: userId, token_hash: await sha256(token), purpose, created_by: by, expires_at: expires });
  if (error) throw new Error(error.message);
  return { token, expires };
}
async function findLink(token: string) {
  if (!token || token.length < 20) return null;
  const { data } = await admin.from("account_links").select("id, user_id, purpose, expires_at, used_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!data || data.used_at || new Date(data.expires_at) < new Date()) return null;
  return data;
}
async function freeUsername(base: string) {
  let u = cleanUsername(base).replace(/^[._-]+|[._-]+$/g, "").slice(0, 24) || "student";
  if (u.length < 3) u = `${u}-st`;
  for (let i = 0; i < 50; i++) {
    const cand = i ? `${u}${i + 1}` : u;
    const { data } = await admin.from("profiles").select("id").eq("username", cand).maybeSingle();
    if (!data) return cand;
  }
  return `${u}-${crypto.randomUUID().slice(0, 6)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body: Record<string, string>;
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const action = body.action;

  try {
    if (action === "status") {
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      return json({ hasAdmin: (count ?? 0) > 0 });
    }

    if (action === "setup") {
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if ((count ?? 0) > 0) return json({ error: "Admin already exists" }, 403);
      const { data: sc } = await admin.from("app_secrets").select("value").eq("key", "setup_code").maybeSingle();
      const code = sc?.value;
      if (!code || body.setup_code !== code) return json({ error: "Wrong setup code" }, 403);
      const { email, password, full_name } = body;
      if (!email || !password || password.length < 8) return json({ error: "Email and a password of 8+ characters are required" }, 400);
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        app_metadata: { role: "admin" }, user_metadata: { full_name: full_name ?? "" },
      });
      if (error) return json({ error: error.message }, 400);
      await admin.from("profiles").update({ role: "admin", full_name: full_name ?? "" }).eq("id", data.user.id);
      return json({ ok: true });
    }

    if (action === "link_info") {
      const l = await findLink(body.token);
      if (!l) return json({ ok: false });
      const { data: p } = await admin.from("profiles").select("full_name, email").eq("id", l.user_id).single();
      return json({ ok: true, purpose: l.purpose, email: p?.email, full_name: p?.full_name });
    }

    if (action === "redeem_link") {
      const l = await findLink(body.token);
      if (!l) return json({ error: "This link has expired or was already used. Ask your teacher for a new one." }, 400);
      const password = body.password ?? "";
      if (password.length < 8) return json({ error: "Choose a password of at least 8 characters" }, 400);
      // mark used first, so the same link can't set a password twice
      const { data: claimed } = await admin.from("account_links").update({ used_at: new Date().toISOString() }).eq("id", l.id).is("used_at", null).select("id");
      if (!claimed?.length) return json({ error: "This link was already used" }, 400);
      const { error } = await admin.auth.admin.updateUserById(l.user_id, { password });
      if (error) return json({ error: error.message }, 400);
      await admin.from("profiles").update({ password_set_at: new Date().toISOString() }).eq("id", l.user_id);
      const { data: p } = await admin.from("profiles").select("email").eq("id", l.user_id).single();
      return json({ ok: true, email: p?.email });
    }

    const caller = await callerIsAdmin(req);
    if (!caller) return json({ error: "Admins only" }, 403);

    // a non-owner teacher may only manage the students assigned to them
    const ownsStudent = async (sid: string) => {
      if (caller.owner) return true;
      const { data: s } = await admin.from("profiles").select("teacher_id, preview_of").eq("id", sid).maybeSingle();
      return !!s && (s.teacher_id === caller.id || s.preview_of === caller.id);
    };

    if (action === "preview") {
      if (!caller.canPreview) return json({ error: "Ask Julie to give you \"View as student\" access" }, 403);
      let { data: pv } = await admin.from("profiles").select("id, email").eq("preview_of", caller.id).maybeSingle();
      if (pv && String(body.reset) === "true") { await admin.auth.admin.deleteUser(pv.id); pv = null; }
      if (!pv) {
        const username = `preview-${caller.id.slice(0, 8)}`;
        const email = `${username}@${LOGIN_DOMAIN}`;
        const { data: me } = await admin.from("profiles").select("full_name").eq("id", caller.id).single();
        const password = crypto.randomUUID() + crypto.randomUUID(); // never shown; sign-in is by one-time token only
        const { data, error } = await admin.auth.admin.createUser({
          email, password, email_confirm: true,
          app_metadata: { role: "student", username }, user_metadata: { full_name: "Student preview" },
        });
        if (error) return json({ error: error.message }, 400);
        await admin.from("profiles").update({
          role: "student", username, preview_of: caller.id,
          full_name: `Student preview${me?.full_name ? ` (${me.full_name})` : ""}`,
        }).eq("id", data.user.id);
        await admin.from("writing_docs").insert({ student_id: data.user.id, task_id: null, title: "My writing notebook" });
        pv = { id: data.user.id, email };
      }
      const { error: se } = await admin.rpc("preview_sync", { p_student: pv.id });
      if (se) return json({ error: se.message }, 400);
      const { data: link, error: le } = await admin.auth.admin.generateLink({ type: "magiclink", email: pv.email });
      if (le) return json({ error: le.message }, 400);
      return json({ ok: true, token_hash: link.properties.hashed_token });
    }

    if (action === "create_student") {
      const email = (body.email ?? "").trim().toLowerCase();
      const full_name = (body.full_name ?? "").trim();
      if (!isEmail(email)) return json({ error: "Enter the student's email" }, 400);
      if (email.endsWith(`@${LOGIN_DOMAIN}`)) return json({ error: "Use the student's real email" }, 400);
      const username = await freeUsername(email.split("@")[0]);
      const { data, error } = await admin.auth.admin.createUser({
        email, password: crypto.randomUUID() + crypto.randomUUID(), email_confirm: true, // the student sets their own via the link
        app_metadata: { role: "student", username }, user_metadata: { full_name },
      });
      if (error) return json({ error: error.message.includes("already") ? "This email already has an account" : error.message }, 400);
      const id = data.user.id;
      const teacher = caller.owner ? (body.teacher_id || caller.id) : caller.id;
      await admin.from("profiles").update({ role: "student", username, email, full_name, teacher_id: teacher }).eq("id", id);
      // every student gets a personal writing document the moment the account is created
      await admin.from("writing_docs").insert({ student_id: id, task_id: null, title: "My writing notebook" });
      const link = await makeLink(id, "invite", caller.id);
      return json({ ok: true, id, email, ...link });
    }

    if (action === "student_link") {
      const { student_id } = body;
      const { data: p } = await admin.from("profiles").select("role, email, password_set_at").eq("id", student_id).single();
      if (p?.role !== "student") return json({ error: "Not a student" }, 400);
      if (!(await ownsStudent(student_id))) return json({ error: "Not your student" }, 403);
      if (!p.email || p.email.endsWith(`@${LOGIN_DOMAIN}`)) return json({ error: "Add the student's email first" }, 400);
      const link = await makeLink(student_id, p.password_set_at ? "reset" : "invite", caller.id);
      return json({ ok: true, email: p.email, ...link });
    }

    if (action === "set_email") {
      const { student_id } = body;
      const email = (body.email ?? "").trim().toLowerCase();
      if (!isEmail(email) || email.endsWith(`@${LOGIN_DOMAIN}`)) return json({ error: "Enter the student's real email" }, 400);
      const { data: p } = await admin.from("profiles").select("role").eq("id", student_id).single();
      if (p?.role !== "student") return json({ error: "Not a student" }, 400);
      if (!(await ownsStudent(student_id))) return json({ error: "Not your student" }, 403);
      const { error } = await admin.auth.admin.updateUserById(student_id, { email, email_confirm: true });
      if (error) return json({ error: error.message.includes("already") ? "This email already has an account" : error.message }, 400);
      await admin.from("profiles").update({ email }).eq("id", student_id);
      return json({ ok: true, email });
    }

    if (action === "create_admin") {
      if (!caller.owner) return json({ error: "Only Julie can add teachers" }, 403);
      const email = (body.email ?? "").trim().toLowerCase();
      const { password, full_name } = body;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter a valid email" }, 400);
      if (email.endsWith(`@${LOGIN_DOMAIN}`)) return json({ error: "Use a real email for admin accounts" }, 400);
      if (!password || password.length < 8) return json({ error: "Admin password must be at least 8 characters" }, 400);
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        app_metadata: { role: "admin" }, user_metadata: { full_name: full_name ?? "" },
      });
      if (error) return json({ error: error.message.includes("already") ? "This email already has an account" : error.message }, 400);
      await admin.from("profiles").update({ role: "admin", full_name: full_name ?? "" }).eq("id", data.user.id);
      return json({ ok: true, id: data.user.id });
    }

    if (action === "delete_admin") {
      const { admin_id } = body;
      if (!caller.owner) return json({ error: "Only Julie can remove teachers" }, 403);
      if (admin_id === caller.id) return json({ error: "You can't delete your own account" }, 400);
      const { data: p } = await admin.from("profiles").select("role").eq("id", admin_id).single();
      if (p?.role !== "admin") return json({ error: "Not an admin" }, 400);
      const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if ((count ?? 0) <= 1) return json({ error: "At least one admin must remain" }, 400);
      const { error } = await admin.auth.admin.deleteUser(admin_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "set_password") {
      const { student_id, password } = body;
      const { data: p } = await admin.from("profiles").select("role").eq("id", student_id).single();
      if (!p || p.role === "none") return json({ error: "Account not found" }, 400);
      if (p.role === "admin" ? (student_id !== caller.id && !caller.owner) : !(await ownsStudent(student_id)))
        return json({ error: "Not your student" }, 403);
      const min = p.role === "admin" ? 8 : 6;
      if (!password || password.length < min) return json({ error: `Password must be at least ${min} characters` }, 400);
      const { error } = await admin.auth.admin.updateUserById(student_id, { password });
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === "delete_student") {
      const { student_id } = body;
      const { data: p } = await admin.from("profiles").select("role").eq("id", student_id).single();
      if (p?.role !== "student") return json({ error: "Not a student" }, 400);
      if (!(await ownsStudent(student_id))) return json({ error: "Not your student" }, 403);
      const { error } = await admin.auth.admin.deleteUser(student_id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
