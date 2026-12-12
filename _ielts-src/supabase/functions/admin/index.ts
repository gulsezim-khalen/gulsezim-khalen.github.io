// Admin API for the IELTS platform.
// Actions:
//   setup          – create the first admin account (only works while no admin exists)
//   create_student – admin creates a student login (username + password)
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
      const username = cleanUsername(body.username ?? "");
      const { password, full_name } = body;
      if (username.length < 3) return json({ error: "Username must be at least 3 letters/digits" }, 400);
      if (!password || password.length < 6) return json({ error: "Password must be at least 6 characters" }, 400);
      const email = `${username}@${LOGIN_DOMAIN}`;
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true,
        app_metadata: { role: "student", username }, user_metadata: { full_name: full_name ?? "" },
      });
      if (error) return json({ error: error.message.includes("already") ? "This username is taken" : error.message }, 400);
      const id = data.user.id;
      const teacher = caller.owner ? (body.teacher_id || caller.id) : caller.id;
      await admin.from("profiles").update({ role: "student", username, full_name: full_name ?? "", teacher_id: teacher }).eq("id", id);
      // every student gets a personal writing document the moment the account is created
      await admin.from("writing_docs").insert({ student_id: id, task_id: null, title: "My writing notebook" });
      return json({ ok: true, id, username });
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
