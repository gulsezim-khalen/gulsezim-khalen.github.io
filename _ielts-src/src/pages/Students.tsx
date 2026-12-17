import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase, callAdmin } from "../lib/supabase";
import type { Profile } from "../lib/types";
import { useAuth } from "../auth";
import { Avatar, Empty, Icon, Modal, Spinner, fmtDate } from "../components/ui";
import { fuzzyMatch } from "../lib/fuzzy";
import { InviteBox, type Invite } from "../components/InviteBox";

export function genPassword() {
  const w = ["band", "essay", "fluent", "lexis", "cohere", "tense", "cue", "skim", "scan", "topic"];
  return `${w[Math.floor(Math.random() * w.length)]}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export default function Students() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Profile[] | null>(null);
  const [counts, setCounts] = useState<Record<string, { lessons: number; pending: number }>>({});
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: "", email: "" });
  const [created, setCreated] = useState<(Invite & { id: string }) | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const { profile: me } = useAuth();
  const owner = !!me?.is_owner;
  const [teachers, setTeachers] = useState<Profile[]>([]);
  const [tf, setTf] = useState("");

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
      const r = await callAdmin<{ id: string; email: string; token: string; expires: string }>("create_student", owner ? { ...f, teacher_id: tf || me!.id } : f);
      setCreated({ id: r.id, email: r.email, token: r.token, expires: r.expires, name: f.full_name, purpose: "invite" });
      load();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  const close = () => { setOpen(false); setCreated(null); setErr(null); setF({ full_name: "", email: "" }); };

  if (!list) return <Spinner />;
  const tName = (id?: string | null) => { const t = teachers.find((x) => x.id === id); return t ? (t.id === me?.id ? "You" : (t.full_name || t.email || "").split(" ")[0]) : "No teacher"; };
  const shownList = list.filter((s) => !q || fuzzyMatch(q, `${s.full_name} ${s.username} ${s.email}`));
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
      {list.length === 0 ? <Empty title="No students yet"><p>Add a student with their email — you'll get a link to send them, where they choose their own password.</p></Empty> : (
        <div className="list">
          {list.length > 6 && <div style={{ padding: 8 }}><input className="input" placeholder={`Search ${list.length} students…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
          {shownList.map((s) => (
            <Link key={s.id} to={`/students/${s.id}`}>
              <Avatar p={s} />
              <span className="grow"><b>{s.full_name || s.username}</b><span className="muted small">{s.email && !s.email.endsWith("@students.julie-ielts.app") ? s.email : `@${s.username}`} · since {fmtDate(s.created_at, false)}</span></span>
              {s.current_band && <span className="band-chip" title="The student's latest IELTS band score"><small>Latest band</small><b>{Number(s.current_band).toFixed(1)}</b></span>}
              {owner && teachers.length > 1 && <span className="pill ghost" title="Teacher">{tName(s.teacher_id)}</span>}
              <span className="pill ghost">{counts[s.id]?.lessons ?? 0} lessons open</span>
              {counts[s.id]?.pending ? <span className="pill warn">{counts[s.id].pending} to check</span> : null}
            </Link>
          ))}
        </div>
      )}

      {open && (
        <Modal title={created ? "Account created" : "New student"} onClose={close}
          foot={created ? <>
            <button className="btn quiet sm" onClick={close}>Done</button>
            <button className="btn fill sm" onClick={() => { const id = created.id; close(); nav(`/students/${id}`); }}>Open student</button>
          </> : <>
            <button className="btn quiet sm" onClick={close}>Cancel</button>
            <button className="btn fill sm" disabled={busy || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())} onClick={create}>{busy ? "Creating…" : "Create account"}</button>
          </>}>
          {created ? <InviteBox invite={created} /> : (
            <div className="stack">
              <label className="f">Full name<input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
              <label className="f">Student's email<span className="hint">This becomes their login. No password needed — they choose it themselves from the link you'll get.</span>
<input className={`input ${f.email.trim() ? (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()) ? "good" : "bad") : ""}`} type="email" autoComplete="off" placeholder="student@gmail.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
                {f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim()) && <span className="field-msg">That doesn't look like an email yet — e.g. name@gmail.com</span>}
                {/^[^@\s]+@?$/.test(f.email.trim()) && f.email.trim() && <span className="row" style={{ gap: 6, marginTop: 6 }}>{["gmail.com", "mail.ru", "icloud.com", "outlook.com"].map((d) => <button key={d} type="button" className="chip" onClick={() => setF({ ...f, email: f.email.trim().replace(/@$/, "") + "@" + d })}>@{d}</button>)}</span>}
              </label>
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
