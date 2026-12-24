import { COURSES, type CourseId } from "../lib/courses";
import { coursesFor, inSpace, useStudentCourses, type SpaceFilter } from "../lib/space";
import { CourseBadge, SpaceTabs } from "../components/CourseTabs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { callFn, signedUrl, supabase } from "../lib/supabase";
import { hwStatus, type Assignment, type AssignmentTarget, type Material, type Profile } from "../lib/types";
import { Empty, HoldButton, Icon, Modal, Spinner, fmtDate, useToast } from "../components/ui";

type Row = Assignment & { assignment_targets: AssignmentTarget[] };
type Mine = AssignmentTarget & { assignments: Assignment };
type LessonLite = { course?: string; id: string; title: string; section: string };
type MatLite = Pick<Material, "id" | "name" | "kind" | "url" | "storage_path" | "course">;

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const firstName = (p?: Pick<Profile, "full_name" | "username">) => (p?.full_name || p?.username || "Student").split(" ")[0];

/** "due in 3 days" / "overdue" pill for a deadline. */
function DuePill({ at, done }: { at: string | null; done?: boolean }) {
  if (!at) return <span className="pill ghost">No deadline</span>;
  if (done) return <span className="pill ghost">{fmtDate(at)}</span>;
  const ms = new Date(at).getTime() - Date.now();
  if (ms < 0) return <span className="pill bad">Overdue</span>;
  const h = Math.floor(ms / 3.6e6);
  const label = h >= 48 ? `${Math.floor(h / 24)} days left` : h >= 1 ? `${h} h left` : "Under an hour";
  return <span className={`pill ${h < 24 ? "warn" : "ghost"}`}>{label}</span>;
}

function StatusPill({ t }: { t: Pick<AssignmentTarget, "submitted_at" | "reviewed_at"> }) {
  const s = hwStatus(t);
  return s === "reviewed" ? <span className="pill ok">Checked</span>
    : s === "submitted" ? <span className="pill warn">Handed in</span>
    : <span className="pill ghost">Assigned</span>;
}

async function openMaterial(m: MatLite) {
  if (m.kind === "url" && m.url) return window.open(m.url, "_blank", "noopener");
  if (m.storage_path) window.open(await signedUrl(m.storage_path), "_blank", "noopener");
}

export default function Homework() {
  const { isAdmin } = useAuth();
  return isAdmin ? <TeacherView /> : <StudentView />;
}

/* ───────────────────────────── teacher ───────────────────────────── */

function TeacherView() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [students, setStudents] = useState<Profile[]>([]);
  const [lessons, setLessons] = useState<LessonLite[]>([]);
  const [mats, setMats] = useState<MatLite[]>([]);
  const [linked, setLinked] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<"check" | "open" | "all">("check");
  const sc = useStudentCourses();
  const [space, setSpace] = useState<SpaceFilter>("all");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const [review, setReview] = useState<{ a: Row; t: AssignmentTarget } | null>(null);

  const load = useCallback(async () => {
    const [a, s, l, m, t] = await Promise.all([
      supabase.from("assignments").select("*, assignment_targets(*)").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").eq("role", "student").is("preview_of", null).order("full_name"),
      supabase.from("lessons").select("id,title,section,course").order("title"),
      supabase.from("materials").select("id,name,kind,url,storage_path,course").order("name"),
      supabase.from("telegram_links").select("student_id"),
    ]);
    if (a.error) toast(a.error.message);
    setRows((a.data ?? []) as Row[]);
    setStudents((s.data ?? []) as Profile[]);
    setLessons((l.data ?? []) as LessonLite[]);
    setMats((m.data ?? []) as MatLite[]);
    setLinked(new Set((t.data ?? []).map((x: any) => x.student_id)));
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const who = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  if (!rows) return <Spinner />;

  const toCheck = (r: Row) => r.assignment_targets.some((t) => hwStatus(t) === "submitted");
  const isOpen = (r: Row) => r.assignment_targets.some((t) => hwStatus(t) !== "reviewed");
  const coursesOf = (r: Row): CourseId[] => { const l = lessons.find((x) => x.id === r.lesson_id); return l ? coursesFor([], l.course ?? "ielts") : COURSES.map((c) => c.id).filter((c) => r.assignment_targets.some((t) => (sc[t.student_id] ?? []).includes(c))); };
  const mine = rows.filter((r) => inSpace(space, coursesOf(r)));
  const shown = mine.filter((r) => (tab === "check" ? toCheck(r) : tab === "open" ? isOpen(r) : true));
  const nCheck = mine.filter(toCheck).length;

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Between classes</div>
          <h1>Home<em>work</em></h1>
          <p className="lede">Give a student — or everyone — a task with a deadline. They get it here and in Telegram, hand it in, and you check it.</p>
        </div>
        <button className="btn fill" onClick={() => setEdit("new")}>{Icon.plus} New homework</button>
      </div>

      <TelegramStatus students={students.length} linked={linked.size} />

      <div style={{ margin: "22px 0 14px" }}><SpaceTabs value={space} onChange={setSpace} /></div>
      <div className="tabs" style={{ margin: "0 0 18px" }}>
        <button className={tab === "check" ? "on" : ""} onClick={() => setTab("check")}>To check ({nCheck})</button>
        <button className={tab === "open" ? "on" : ""} onClick={() => setTab("open")}>Open</button>
        <button className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>All</button>
      </div>

      {shown.length === 0 ? (
        <Empty title={tab === "check" ? "Nothing waiting for you" : rows.length ? "Nothing here" : "No homework yet"}>
          {rows.length ? "Switch the tab to see the rest." : "Press “New homework” to give the first task."}
        </Empty>
      ) : (
        <div className="stack">
          {shown.map((r) => (
            <div className="card hw-card" key={r.id}>
              <div className="hw-top">
                <div style={{ minWidth: 0 }}>
                  <h3 className="hw-title">{r.title}</h3>
                  <div className="row" style={{ gap: 8, marginTop: 6 }}>
                    <CourseBadge courses={coursesOf(r)} />
                    <DuePill at={r.due_at} done={!isOpen(r)} />
                    {r.due_at && <span className="muted small">{fmtDate(r.due_at)}</span>}
                  </div>
                </div>
                <button className="icon-btn" title="Edit homework" onClick={() => setEdit(r)}>{Icon.edit}</button>
              </div>
              <div className="hw-people">
                {r.assignment_targets.map((t) => {
                  const p = who.get(t.student_id);
                  const st = hwStatus(t);
                  return (
                    <button key={t.id} className={`hw-chip ${st}`} onClick={() => setReview({ a: r, t })}
                      title={st === "submitted" ? "Open to check" : st === "reviewed" ? "Checked — open" : "Not handed in yet"}>
                      <b>{firstName(p)}</b>
                      <span>{st === "reviewed" ? "checked" : st === "submitted" ? "check it" : "assigned"}</span>
                      {!linked.has(t.student_id) && <i className="hw-nt" title="Not connected to Telegram" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && <AssignmentEditor row={edit === "new" ? null : edit} sc={sc} students={students.filter((s) => edit !== "new" || inSpace(space, sc[s.id] ?? []))} lessons={lessons} mats={mats}
        onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      {review && <ReviewModal a={review.a} t={review.t} student={who.get(review.t.student_id)}
        onClose={() => setReview(null)} onSaved={() => { setReview(null); load(); }} />}
    </div>
  );
}

function TelegramStatus({ students, linked }: { students: number; linked: number }) {
  const [st, setSt] = useState<{ configured: boolean; bot?: string; webhook?: boolean } | null>(null);
  useEffect(() => { callFn("tg", { action: "status" }).then(setSt).catch(() => setSt({ configured: false })); }, []);
  if (!st) return null;
  return (
    <div className="card hw-tg">
      <span className="hw-tg-ico">{Icon.inbox}</span>
      <div style={{ minWidth: 0 }}>
        <b>Telegram notifications</b>
        {!st.configured
          ? <p className="muted small">The bot is not connected yet. Add its token in Supabase → Edge Functions → Secrets (name <code>TG_BOT_TOKEN</code>) and reload this page.</p>
          : <p className="muted small">
              Bot <b>@{st.bot}</b> {st.webhook ? "is on" : "could not be switched on — reload to retry"}. {linked} of {students} students are connected.
              {linked < students && " Students connect themselves: they open Homework and press “Connect Telegram”."}
            </p>}
      </div>
    </div>
  );
}

function AssignmentEditor({ row, sc, students, lessons, mats, onClose, onSaved }: {
  row: Row | null; sc: Record<string, CourseId[]>; students: Profile[]; lessons: LessonLite[]; mats: MatLite[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const due = row?.due_at ? new Date(row.due_at) : null;
  const [f, setF] = useState({
    title: row?.title ?? "", instructions: row?.instructions ?? "",
    date: due ? ymd(due) : "", time: due ? hm(due) : "20:00",
    lesson: row?.lesson_id ?? "", material: row?.material_id ?? "", notify: true,
  });
  const existing = useMemo(() => new Map((row?.assignment_targets ?? []).map((t) => [t.student_id, t])), [row]);
  const [picked, setPicked] = useState<Set<string>>(new Set(existing.keys()));
  const [busy, setBusy] = useState(false);
  // only what every chosen student can open
  const fits = (course?: string) => !picked.size || [...picked].every((id) => (sc[id] ?? []).includes((course ?? "ielts") as CourseId));
  const locked = (id: string) => !!existing.get(id)?.submitted_at;

  const toggle = (id: string) => {
    if (locked(id)) return;
    const n = new Set(picked); n.has(id) ? n.delete(id) : n.add(id); setPicked(n);
  };
  const allOn = students.length > 0 && students.every((s) => picked.has(s.id));
  const dueIso = f.date ? new Date(`${f.date}T${f.time || "20:00"}`).toISOString() : null;

  async function save() {
    if (!f.title.trim()) return toast("Give the homework a title");
    if (!picked.size) return toast("Choose at least one student");
    if (f.date && isNaN(new Date(`${f.date}T${f.time || "20:00"}`).getTime())) return toast("Check the date and time");
    setBusy(true);
    try {
      const body = { title: f.title.trim(), instructions: f.instructions.trim(), due_at: dueIso, lesson_id: f.lesson || null, material_id: f.material || null };
      let id = row?.id ?? "";
      if (row) {
        const { error } = await supabase.from("assignments").update(body).eq("id", row.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("assignments").insert(body).select("id").single();
        if (error || !data) throw error ?? new Error("Could not save");
        id = data.id;
      }
      const removed = [...existing.keys()].filter((s) => !picked.has(s));
      if (removed.length) {
        const { error } = await supabase.from("assignment_targets").delete().eq("assignment_id", id).in("student_id", removed);
        if (error) throw error;
      }
      const added = [...picked].filter((s) => !existing.has(s));
      let newIds: string[] = [];
      if (added.length) {
        const { data, error } = await supabase.from("assignment_targets").insert(added.map((s) => ({ assignment_id: id, student_id: s }))).select("id");
        if (error) throw error;
        newIds = (data ?? []).map((x: any) => x.id);
      }
      // the student must be able to open what is attached
      const all = [...picked];
      if (f.lesson) await supabase.from("lesson_access").upsert(all.map((s) => ({ student_id: s, lesson_id: f.lesson })), { onConflict: "student_id,lesson_id", ignoreDuplicates: true });
      if (f.material) await supabase.from("material_access").upsert(all.map((s) => ({ student_id: s, material_id: f.material })), { onConflict: "student_id,material_id", ignoreDuplicates: true });

      let msg = row ? "Homework updated" : "Homework given";
      if (f.notify && newIds.length) {
        try {
          const r = await callFn<{ sent: number; noLink: number }>("tg", { action: "notify", kind: "new", target_ids: newIds });
          if (r.sent || r.noLink) msg += ` · Telegram: ${r.sent} sent${r.noLink ? `, ${r.noLink} not connected yet` : ""}`;
        } catch { /* Telegram is optional */ }
      }
      toast(msg); onSaved();
    } catch (e: any) { toast(e.message ?? "Could not save"); setBusy(false); }
  }

  async function remove() {
    if (!row) return;
    const { error } = await supabase.from("assignments").delete().eq("id", row.id);
    if (error) return toast(error.message);
    toast("Homework deleted"); onSaved();
  }

  return (
    <Modal title={row ? "Edit homework" : "New homework"} onClose={onClose}
      foot={<>
        {row && <HoldButton className="far-from-save" title="Hold to delete this homework for everyone" onConfirm={remove}>{Icon.trash} Hold to delete</HoldButton>}
        <button className="btn quiet" onClick={onClose}>Cancel</button>
        <button className={`btn fill ${busy ? "working" : ""}`} disabled={busy} onClick={save}>{row ? "Save" : "Give homework"}</button>
      </>}>
      <div className="stack">
        <label className="f">Title<input className="input" value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Task 2 essay: technology and children" /></label>
        <label className="f">Instructions
          <textarea className="input" rows={5} maxLength={20000} value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} placeholder="What exactly should they do? How many words, which task, where to find it…" />
        </label>
        <div className="grid g2">
          <label className="f">Deadline — date<input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label className="f">Time<input className="input" type="time" value={f.time} disabled={!f.date} onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
        </div>
        <div className="grid g2">
          <label className="f">Attach a lesson <span className="hint">optional — the student gets access to it</span>
            <select className="input" value={f.lesson} onChange={(e) => setF({ ...f, lesson: e.target.value })}>
              <option value="">None</option>
              {lessons.filter((l) => l.id === f.lesson || fits(l.course)).map((l) => <option key={l.id} value={l.id}>{l.section} · {l.title}</option>)}
            </select>
          </label>
          <label className="f">Attach a material <span className="hint">optional — from the Library</span>
            <select className="input" value={f.material} onChange={(e) => setF({ ...f, material: e.target.value })}>
              <option value="">None</option>
              {mats.filter((m) => m.id === f.material || fits(m.course)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        </div>
        <div>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <span className="label-s">Who gets it</span>
            <button type="button" className="btn quiet sm" onClick={() => setPicked(allOn ? new Set([...picked].filter(locked)) : new Set(students.map((s) => s.id)))}>
              {allOn ? "Clear" : "Select everyone"}
            </button>
          </div>
          {students.length === 0 ? <p className="muted small">No students yet.</p> : (
            <div className="hw-pick">
              {students.map((s) => (
                <button type="button" key={s.id} className={`hw-opt ${picked.has(s.id) ? "on" : ""}`} aria-pressed={picked.has(s.id)}
                  disabled={locked(s.id)} title={locked(s.id) ? "Already handed in — can't be removed" : ""} onClick={() => toggle(s.id)}>
                  <span className="hw-box">{picked.has(s.id) && Icon.check}</span>{s.full_name || s.username}
                </button>
              ))}
            </div>
          )}
        </div>
        <label className="hw-check"><input type="checkbox" checked={f.notify} onChange={(e) => setF({ ...f, notify: e.target.checked })} />
          <span>Message new students in Telegram right now</span></label>
      </div>
    </Modal>
  );
}

function ReviewModal({ a, t, student, onClose, onSaved }: { a: Row; t: AssignmentTarget; student?: Profile; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [fb, setFb] = useState(t.feedback);
  const [busy, setBusy] = useState(false);
  const st = hwStatus(t);

  async function mark(redo: boolean) {
    setBusy(true);
    const patch = redo ? { feedback: fb.trim(), submitted_at: null, reviewed_at: null } : { feedback: fb.trim(), reviewed_at: new Date().toISOString() };
    const { error } = await supabase.from("assignment_targets").update(patch).eq("id", t.id);
    if (error) { setBusy(false); return toast(error.message); }
    if (!redo) { try { await callFn("tg", { action: "notify", kind: "reviewed", target_ids: [t.id] }); } catch { /* optional */ } }
    toast(redo ? "Sent back to the student" : "Marked as checked"); onSaved();
  }

  return (
    <Modal title={<>{a.title} <span className="muted" style={{ fontWeight: 400 }}>· {student?.full_name || student?.username}</span></>} onClose={onClose}
      foot={<>
        <button className="btn quiet" onClick={onClose}>Close</button>
        {st !== "assigned" && <button className="btn" disabled={busy} onClick={() => mark(true)}>Ask to redo</button>}
        {st !== "assigned" && <button className={`btn fill ${busy ? "working" : ""}`} disabled={busy} onClick={() => mark(false)}>{st === "reviewed" ? "Update feedback" : "Mark as checked"}</button>}
      </>}>
      <div className="stack">
        <div className="row" style={{ gap: 8 }}>
          <StatusPill t={t} />
          {t.submitted_at && <span className="muted small">handed in {fmtDate(t.submitted_at)}</span>}
          {a.due_at && <span className="muted small">· due {fmtDate(a.due_at)}</span>}
        </div>
        {st === "assigned"
          ? <p className="muted">{firstName(student)} has not handed this in yet.</p>
          : <>
              <div><div className="label-s">Their answer</div><div className="hw-answer">{t.answer || <span className="muted">No text — they marked it as done.</span>}</div></div>
              <label className="f">Your feedback
                <textarea className="input" rows={5} maxLength={20000} value={fb} onChange={(e) => setFb(e.target.value)} placeholder="What was good, what to fix next time…" />
              </label>
            </>}
      </div>
    </Modal>
  );
}

/* ───────────────────────────── student ───────────────────────────── */

function StudentView() {
  const toast = useToast();
  const { profile } = useAuth();
  const [rows, setRows] = useState<Mine[] | null>(null);
  const [open, setOpen] = useState<Mine | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("assignment_targets").select("*, assignments(*)").eq("student_id", profile!.id);
    if (error) toast(error.message);
    setRows(((data ?? []) as Mine[]).filter((r) => r.assignments));
  }, [profile, toast]);
  useEffect(() => { load(); }, [load]);

  if (!rows) return <Spinner />;
  const byDue = (a: Mine, b: Mine) => (a.assignments.due_at ?? "9").localeCompare(b.assignments.due_at ?? "9");
  const todo = rows.filter((r) => hwStatus(r) === "assigned").sort(byDue);
  const sent = rows.filter((r) => hwStatus(r) === "submitted").sort(byDue);
  const done = rows.filter((r) => hwStatus(r) === "reviewed").sort((a, b) => (b.reviewed_at ?? "").localeCompare(a.reviewed_at ?? ""));

  const Group = ({ title, items }: { title: string; items: Mine[] }) => items.length === 0 ? null : (
    <section>
      <h2 className="hw-h">{title} <span className="muted">{items.length}</span></h2>
      <div className="stack">
        {items.map((r) => (
          <button key={r.id} className="card hw-card hw-tap" onClick={() => setOpen(r)}>
            <div className="hw-top">
              <div style={{ minWidth: 0, textAlign: "left" }}>
                <h3 className="hw-title">{r.assignments.title}</h3>
                <div className="row" style={{ gap: 8, marginTop: 6 }}>
                  <StatusPill t={r} />
                  <DuePill at={r.assignments.due_at} done={hwStatus(r) !== "assigned"} />
                </div>
              </div>
              <span className="hw-go">{Icon.up}</span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <div style={{ maxWidth: 820 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">From your teacher</div>
          <h1>Home<em>work</em></h1>
          <p className="lede">{todo.length ? `${todo.length} to do.` : "You're all caught up."} Hand each task in when it's ready — Julie will check it.</p>
        </div>
      </div>
      <TelegramConnect />
      {rows.length === 0 ? <Empty title="No homework yet">When Julie gives you a task, it will appear here.</Empty> : (
        <div className="stack lg" style={{ marginTop: 22 }}>
          <Group title="To do" items={todo} />
          <Group title="Handed in" items={sent} />
          <Group title="Checked" items={done} />
        </div>
      )}
      {open && <HandIn row={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); load(); }} />}
    </div>
  );
}

function TelegramConnect() {
  const { profile } = useAuth();
  const toast = useToast();
  const [state, setState] = useState<"loading" | "off" | "none" | "linked">("loading");
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    const { data } = await supabase.from("telegram_links").select("student_id").eq("student_id", profile!.id).maybeSingle();
    setState((s) => (data ? "linked" : s === "off" ? "off" : "none"));
  }, [profile]);
  useEffect(() => {
    check();
    const on = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [check]);

  async function connect() {
    setBusy(true);
    try {
      const r = await callFn<{ configured: boolean; url?: string }>("tg", { action: "link" });
      if (!r.configured || !r.url) { setState("off"); toast("Telegram is not set up yet"); }
      else window.open(r.url, "_blank", "noopener");
    } catch (e: any) { toast(e.message ?? "Could not start"); }
    setBusy(false);
  }
  async function disconnect() {
    const { error } = await supabase.from("telegram_links").delete().eq("student_id", profile!.id);
    if (error) return toast(error.message);
    toast("Telegram notifications are off"); setState("none");
  }

  if (state === "loading" || state === "off") return null;
  return (
    <div className="card hw-tg">
      <span className="hw-tg-ico">{Icon.inbox}</span>
      <div>
        <b>{state === "linked" ? "Telegram is connected" : "Get homework in Telegram"}</b>
        <p className="muted small">{state === "linked"
          ? "You'll get a message about new homework and before a deadline."
          : "Press the button, then “Start” in Telegram. We'll message you about new homework and deadlines."}</p>
      </div>
      {state === "linked"
        ? <button className="btn quiet sm" onClick={disconnect}>Turn off</button>
        : <button className={`btn fill sm ${busy ? "working" : ""}`} disabled={busy} onClick={connect}>Connect Telegram</button>}
    </div>
  );
}

function HandIn({ row, onClose, onSaved }: { row: Mine; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const a = row.assignments;
  const st = hwStatus(row);
  const [ans, setAns] = useState(row.answer);
  const [busy, setBusy] = useState(false);
  const [lesson, setLesson] = useState<LessonLite | null>(null);
  const [mat, setMat] = useState<MatLite | null>(null);

  useEffect(() => {
    if (a.lesson_id) supabase.from("lessons").select("id,title,section").eq("id", a.lesson_id).maybeSingle().then(({ data }) => setLesson(data as LessonLite | null));
    if (a.material_id) supabase.from("materials").select("id,name,kind,url,storage_path").eq("id", a.material_id).maybeSingle().then(({ data }) => setMat(data as MatLite | null));
  }, [a.lesson_id, a.material_id]);

  async function submit() {
    setBusy(true);
    const { error } = await supabase.from("assignment_targets").update({ answer: ans.trim(), submitted_at: new Date().toISOString() }).eq("id", row.id);
    if (error) { setBusy(false); return toast(error.message); }
    toast(st === "submitted" ? "Updated" : "Handed in — thank you!"); onSaved();
  }

  return (
    <Modal title={a.title} onClose={onClose}
      foot={st === "reviewed" ? <button className="btn fill" onClick={onClose}>Close</button> : <>
        <button className="btn quiet" onClick={onClose}>Close</button>
        <button className={`btn fill ${busy ? "working" : ""}`} disabled={busy} onClick={submit}>{st === "submitted" ? "Update answer" : "Hand in"}</button>
      </>}>
      <div className="stack">
        <div className="row" style={{ gap: 8 }}><StatusPill t={row} /><DuePill at={a.due_at} done={st !== "assigned"} />{a.due_at && <span className="muted small">{fmtDate(a.due_at)}</span>}</div>
        {a.instructions && <div className="hw-answer">{a.instructions}</div>}
        {(lesson || mat) && (
          <div className="row" style={{ gap: 8 }}>
            {lesson && <Link className="btn sm" to={`/lessons/${lesson.id}`} onClick={onClose}>{Icon.book} {lesson.title}</Link>}
            {mat && <button className="btn sm" onClick={() => openMaterial(mat).catch((e) => toast(e.message))}>{Icon.ext} {mat.name}</button>}
          </div>
        )}
        {st === "reviewed" ? (
          <>
            <div><div className="label-s">Your answer</div><div className="hw-answer">{row.answer || <span className="muted">No text.</span>}</div></div>
            <div><div className="label-s">Feedback from Julie</div><div className="hw-answer fb">{row.feedback || <span className="muted">Checked — no comment.</span>}</div></div>
          </>
        ) : (
          <label className="f">Your answer <span className="hint">write it here, or add a short note if you did it elsewhere (a lesson, a writing page)</span>
            <textarea className="input" rows={7} maxLength={20000} value={ans} onChange={(e) => setAns(e.target.value)} />
          </label>
        )}
      </div>
    </Modal>
  );
}
