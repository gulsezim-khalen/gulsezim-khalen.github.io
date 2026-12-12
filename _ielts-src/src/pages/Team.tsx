import { useEffect, useState } from "react";
import { supabase, callAdmin } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Profile } from "../lib/types";
import { Avatar, Icon, Modal, Spinner, fmtDate, useToast } from "../components/ui";

const genPw = () => `Studio-${Math.random().toString(36).slice(2, 6)}-${Math.floor(1000 + Math.random() * 9000)}`;

export default function Team() {
  const { profile } = useAuth();
  const toast = useToast();
  const [list, setList] = useState<Profile[] | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: "", email: "", password: genPw() });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState<{ p: Profile; value: string } | null>(null);

  const owner = !!profile?.is_owner;
  const [studentsOf, setStudentsOf] = useState<Record<string, number>>({});
  const load = () => {
    supabase.from("profiles").select("teacher_id").eq("role", "student").is("preview_of", null).then(({ data }) => {
      const c: Record<string, number> = {}; (data ?? []).forEach((x: any) => { if (x.teacher_id) c[x.teacher_id] = (c[x.teacher_id] ?? 0) + 1; }); setStudentsOf(c);
    });
    return  supabase.from("profiles").select("*").eq("role", "admin").order("created_at").then(({ data }) => setList((data ?? []) as Profile[]));
  };
  useEffect(() => { load(); }, []);

  async function create() {
    setBusy(true); setErr(null);
    try { await callAdmin("create_admin", f); setCreated({ email: f.email.trim().toLowerCase(), password: f.password }); load(); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const close = () => { setOpen(false); setCreated(null); setErr(null); setF({ full_name: "", email: "", password: genPw() }); };

  if (!list) return <Spinner />;
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Team</div>
          <h1>Teachers <em>&amp; access</em></h1>
          <p className="lede">{owner
            ? "You are the head teacher: you see every student and decide which teacher works with whom (on the student's page). Other teachers see only their own students. Lessons, library and the programme are shared."
            : "Teachers share lessons, library and the programme, and each sees only the students assigned to them. Julie manages the team."}</p>
        </div>
        {owner && <button className="btn fill" onClick={() => setOpen(true)}>{Icon.plus} New teacher</button>}
      </div>
      <div className="list">
        {list.map((a) => (
          <div key={a.id}>
            <Avatar p={a} />
            <span className="grow"><b>{a.full_name || a.email}{a.id === profile?.id ? " (you)" : ""}</b><span className="muted small">{a.email} · {a.is_owner ? "head teacher" : `${studentsOf[a.id] ?? 0} students`} · since {fmtDate(a.created_at, false)}</span></span>
            {owner && !a.is_owner && <label className="pill ghost" style={{ cursor: "pointer", gap: 6 }} title="Lets this teacher open the platform as a student">
              <input type="checkbox" checked={!!a.can_preview} onChange={async (e) => {
                const { error } = await supabase.from("profiles").update({ can_preview: e.target.checked }).eq("id", a.id);
                if (error) toast(error.message); else { toast(e.target.checked ? "View as student allowed" : "View as student turned off"); load(); }
              }} /> View as student</label>}
            {!owner && a.can_preview && !a.is_owner && <span className="pill ghost">View as student</span>}
            {owner && a.id !== profile?.id && <>
              <button className="btn quiet sm" onClick={() => setPw({ p: a, value: genPw() })}>{Icon.key} New password</button>
              <button className="icon-btn danger" title="Delete admin" onClick={async () => {
                if (!confirm(`Delete the admin account of ${a.full_name || a.email}?`)) return;
                try { await callAdmin("delete_admin", { admin_id: a.id }); toast("Admin deleted"); load(); } catch (e: any) { toast(e.message); }
              }}>{Icon.trash}</button>
            </>}
          </div>
        ))}
      </div>

      {open && (
        <Modal title={created ? "Teacher added" : "New teacher"} onClose={close}
          foot={created ? <>
            <button className="btn quiet sm" onClick={() => { navigator.clipboard.writeText(`IELTS Studio (admin)\n${location.origin}${location.pathname}\nLogin: ${created.email}\nPassword: ${created.password}`); toast("Copied"); }}>{Icon.copy} Copy login details</button>
            <button className="btn fill sm" onClick={close}>Done</button>
          </> : <>
            <button className="btn quiet sm" onClick={close}>Cancel</button>
            <button className="btn fill sm" disabled={busy || !f.email || f.password.length < 8} onClick={create}>{busy ? "Creating…" : "Add teacher"}</button>
          </>}>
          {created ? (
            <div className="stack">
              <p>Send these to the new admin. They can change the password in their Profile.</p>
              <div className="card plain tight" style={{ fontFamily: "monospace", fontSize: 15 }}>
                <div>Login: <b>{created.email}</b></div><div>Password: <b>{created.password}</b></div>
              </div>
            </div>
          ) : (
            <div className="stack">
              <label className="f">Full name<input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
              <label className="f">Email<span className="hint">This is their login</span><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label className="f">Password<span className="hint">At least 8 characters</span>
                <div className="row"><input className="input" style={{ flex: 1 }} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
                  <button type="button" className="btn quiet sm" onClick={() => setF({ ...f, password: genPw() })}>New</button></div></label>
              <div className="note">A new teacher sees only the students you assign to them. "View as student" is off until you turn it on here.</div>
              {err && <div className="err">{err}</div>}
            </div>
          )}
        </Modal>
      )}

      {pw && (
        <Modal title={`New password for ${pw.p.full_name || pw.p.email}`} onClose={() => setPw(null)}
          foot={<><button className="btn quiet sm" onClick={() => setPw(null)}>Cancel</button>
            <button className="btn fill sm" onClick={async () => {
              try { await callAdmin("set_password", { student_id: pw.p.id, password: pw.value }); navigator.clipboard?.writeText(`Login: ${pw.p.email}\nPassword: ${pw.value}`); toast("Password changed and copied"); setPw(null); }
              catch (e: any) { toast(e.message); }
            }}>Save password</button></>}>
          <label className="f">Password<span className="hint">At least 8 characters</span><input className="input" value={pw.value} onChange={(e) => setPw({ ...pw, value: e.target.value })} /></label>
        </Modal>
      )}
    </div>
  );
}
