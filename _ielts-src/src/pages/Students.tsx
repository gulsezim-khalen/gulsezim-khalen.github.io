import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase, callAdmin } from "../lib/supabase";
import type { Profile } from "../lib/types";
import { useAuth } from "../auth";
import { Avatar, Empty, Icon, Modal, Spinner, fmtDate, useToast } from "../components/ui";

export function genPassword() {
  const w = ["band", "essay", "fluent", "lexis", "cohere", "tense", "cue", "skim", "scan", "topic"];
  return `${w[Math.floor(Math.random() * w.length)]}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function Students() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Profile[] | null>(null);
  const [counts, setCounts] = useState<Record<string, { lessons: number; pending: number }>>({});
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: "", username: "", password: genPassword() });
  const [created, setCreated] = useState<{ id: string; username: string; password: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const { profile: me } = useAuth();
  const owner = !!me?.is_owner;
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [tf, setTf] = useState("");
  const toast = useToast();

  async function load() {
    supabase.from("profiles").select("*").eq("role", "admin").order("created_at").then(({ data }) => setTeachers((data ?? []) as Profile[]));
    const [p, la, d] = await Promise.all([
      supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null).order("created_at", { ascending: false }),
      supabase.from("lesson_access").select("student_id"),
      supabase.from("writing_docs").select("student_id,status").eq("status", "submitted"),
    ]);
    setList((p.data ?? []) as Profile[]);
    const c: Record<string, { lessons: number; pending: number }> = {};
    (la.data ?? []).forEach((x: any) => { (c[x.student_id] ??= { lessons: 0, pending: 0 }).lessons++; });
    (d.data ?? []).forEach((x: any) => { (c[x.student_id] ??= { lessons: 0, pending: 0 }).pending++; });
    setCounts(c);
  }
  useEffect(() => { load(); }, []);

  async function create() {
    setBusy(true); setErr(null);
    try {
      const r = await callAdmin<{ id: string; username: string }>("create_student", owner ? { ...f, teacher_id: tf || me!.id } : f);
      setCreated({ id: r.id, username: r.username, password: f.password });
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const close = () => { setOpen(false); setCreated(null); setErr(null); setF({ full_name: "", username: "", password: genPassword() }); };

  if (!list) return <Spinner />;
  const tName = (id?: string | null) => { const t = teachers.find((x) => x.id === id); return t ? (t.id === me?.id ? "You" : (t.full_name || t.email || "").split(" ")[0]) : "No teacher"; };
  const shownList = list.filter((s) => !q || `${s.full_name} ${s.username}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="page-head">
        <div>
          <div className="eyebrow">Students</div>
          <h1>Your <em>students</em></h1>
          <p className="lede">{owner ? "You see every student. Assign each one to a teacher on the student's page — teachers see only their own students." : "The students assigned to you. Julie assigns students to teachers."}</p>
        </div>
        <button className="btn fill" onClick={() => setOpen(true)}>{Icon.plus} New student</button>
      </div>
      {list.length === 0 ? <Empty title="No students yet"><p>Create the first login — you'll get a username and password to send to the student.</p></Empty> : (
        <div className="list">
          {list.length > 6 && <div style={{ padding: 8 }}><input className="input" placeholder={`Search ${list.length} students…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
          {shownList.map((s) => (
            <Link key={s.id} to={`/students/${s.id}`}>
              <Avatar p={s} />
              <span className="grow"><b>{s.full_name || s.username}</b><span className="muted small">@{s.username} · since {fmtDate(s.created_at, false)}</span></span>
              {s.current_band && <span className="band-chip" title="The student's latest IELTS band score"><small>Latest band</small><b>{Number(s.current_band).toFixed(1)}</b></span>}
              {owner && teachers.length > 1 && <span className="pill ghost" title="Teacher">{tName(s.teacher_id)}</span>}
              <span className="pill ghost">{counts[s.id]?.lessons ?? 0} lessons open</span>
              {counts[s.id]?.pending ? <span className="pill warn">{counts[s.id].pending} to check</span> : null}
            </Link>
          ))}
        </div>
      )}

      {open && (
        <Modal title={created ? "Login created" : "New student"} onClose={close}
          foot={created ? <>
            <button className="btn quiet sm" onClick={() => { navigator.clipboard.writeText(`IELTS Studio\n${location.origin}${location.pathname}\nLogin: ${created.username}\nPassword: ${created.password}`); toast("Copied"); }}>{Icon.copy} Copy for student</button>
            <button className="btn fill sm" onClick={() => { const id = created.id; close(); nav(`/students/${id}`); }}>Set access</button>
          </> : <>
            <button className="btn quiet sm" onClick={close}>Cancel</button>
            <button className="btn fill sm" disabled={busy || !f.username || !f.password} onClick={create}>{busy ? "Creating…" : "Create login"}</button>
          </>}>
          {created ? (
            <div className="stack">
              <p>Send these to the student. The password is shown only now — you can always set a new one later.</p>
              <div className="card plain tight" style={{ fontFamily: "monospace", fontSize: 15 }}>
                <div>Login: <b>{created.username}</b></div><div>Password: <b>{created.password}</b></div>
              </div>
              <p className="muted small">A personal writing notebook was created for this student.</p>
            </div>
          ) : (
            <div className="stack">
              <label className="f">Full name<input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value, username: f.username || "" })} /></label>
              <label className="f">Login<span className="hint">Latin letters, digits, dot, dash. E.g. aruzhan.k</span>
                <input className="input" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })} /></label>
              <label className="f">Password<span className="hint">At least 6 characters</span>
                <div className="row"><input className="input" style={{ flex: 1 }} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
                  <button className="btn quiet sm" type="button" onClick={() => setF({ ...f, password: genPassword() })}>New</button></div></label>
              {owner && teachers.length > 1 && <label className="f">Teacher<span className="hint">Only this teacher (and you) will see the student</span>
                <select className="input" value={tf || me!.id} onChange={(e) => setTf(e.target.value)}>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}{t.id === me!.id ? " (you)" : ""}</option>)}
                </select></label>}
              {err && <div className="err">{err}</div>}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
