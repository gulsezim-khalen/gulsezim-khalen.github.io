import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase, callAdmin } from "../lib/supabase";
import { useUnsavedGuard } from "../lib/unsaved";
import { city, myTz, offset } from "../lib/tz";
import { useLiveDocs } from "../components/LiveWriting";
import { SECTIONS, type Lesson, type Material, type Profile, type Task, type WritingDoc } from "../lib/types";
import { loadWork, lessonProgress, type StudentWork } from "../lib/progress";
import { Avatar, FileIcon, Icon, Modal, SectionPill, Spinner, fmtDate, useToast, HoldButton } from "../components/ui";
import { genPassword } from "./Students";
import { InviteBox, type Invite } from "../components/InviteBox";
import CoursePlan from "../components/CoursePlan";
import { loadCourses, courseTitle, type CourseId } from "../lib/courses";
import { base, spacesOf, useEntitySpace } from "../lib/space";
import { CoursePicker } from "../components/CourseTabs";
import { useAuth } from "../auth";
import ScheduleTable from "../components/ScheduleTable";
import MyCourse from "./MyCourse";
import { addRecent } from "../lib/recent";
import MockList from "../components/MockList";

export default function StudentDetail() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const toast = useToast();
  const [s, setS] = useState<Profile | null>(null);
  const [missing, setMissing] = useState(false);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [mats, setMats] = useState<Material[]>([]);
  const [lessonMats, setLessonMats] = useState<Record<string, string[]>>({});
  const [la, setLa] = useState<Set<string>>(new Set());
  const [ma, setMa] = useState<Set<string>>(new Set());
  const [courses, setCourses] = useState<CourseId[]>([]);
  const [allMode, setAllMode] = useState(false);
  const [work, setWork] = useState<StudentWork | null>(null);
  const [tab, setTab] = useState<"course" | "table" | "plan" | "access" | "work" | "mock">("course");
  const live = useLiveDocs(id);
  const [reload, setReload] = useState(0);
  const [dirty, setDirty] = useState(false);
  useUnsavedGuard(dirty);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState<string | null>(null);
  const [em, setEm] = useState<string | null>(null);
  const [inv, setInv] = useState<Invite | null>(null);
  async function sendLink() {
    if (!s) return;
    try { const l = await callAdmin<{ token: string; expires: string; email: string }>("student_link", { student_id: s.id }); setInv({ ...l, name: s.full_name, purpose: s.password_set_at ? "reset" : "invite" }); }
    catch (e: any) { toast(e.message); }
  }
  const { profile: me } = useAuth();
  const space = !courses.length ? null : spacesOf(courses).includes("ielts") ? "ielts" as const : "ge" as const;
  useEntitySpace(space);
  const back = `${base(space)}/students`;
  const [teachers, setTeachers] = useState<Profile[]>([]);
  useEffect(() => { supabase.from("profiles").select("*").eq("role", "admin").order("created_at").then(({ data }) => setTeachers((data ?? []) as Profile[])); }, []);

  useEffect(() => {
    (async () => {
      const [p, l, t, m, lm, a1, a2] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", id).single(),
        supabase.from("lessons").select("*").order("class_date", { ascending: false, nullsFirst: true }),
        supabase.from("tasks").select("*"),
        supabase.from("materials").select("*").order("folder").order("name"),
        supabase.from("lesson_materials").select("lesson_id,material_id"),
        supabase.from("lesson_access").select("lesson_id").eq("student_id", id),
        supabase.from("material_access").select("material_id").eq("student_id", id),
      ]);
      if (!p.data) { setMissing(true); return; }
      setS(p.data as Profile);
      addRecent(me?.id, { path: `/students/${id}`, title: (p.data as Profile).full_name || (p.data as Profile).username || "Student", kind: "student" });
      setAllMode(!!(p.data as Profile).all_materials);
      const cs = await loadCourses(id!);
      setCourses(cs);
      setLessons(((l.data ?? []) as Lesson[]).filter((x) => cs.includes((x.course ?? "ielts") as CourseId)));
      setTasks((t.data ?? []) as Task[]);
      setMats(((m.data ?? []) as Material[]).filter((x) => cs.includes((x.course ?? "ielts") as CourseId)));
      const lmm: Record<string, string[]> = {};
      (lm.data ?? []).forEach((x: any) => (lmm[x.lesson_id] ??= []).push(x.material_id));
      setLessonMats(lmm);
      setLa(new Set((a1.data ?? []).map((x: any) => x.lesson_id)));
      setMa(new Set((a2.data ?? []).map((x: any) => x.material_id)));
      setWork(await loadWork(id!));
    })();
  }, [id, reload]);

  const toggle = (set: Set<string>, fn: (s: Set<string>) => void, k: string, on?: boolean) => {
    const n = new Set(set); (on ?? !n.has(k)) ? n.add(k) : n.delete(k); fn(n); setDirty(true);
  };

  async function toggleCourse(c: CourseId, on: boolean) {
    if (dirty) return toast("Save the access changes first");
    if (!on && !confirm(`Close ${courseTitle(c)} for this student? Its lessons and files stop opening, also by a link. Their work is kept.`)) return;
    const { error } = on ? await supabase.from("student_courses").insert({ student_id: id, course: c })
      : await supabase.from("student_courses").delete().eq("student_id", id).eq("course", c);
    if (error) return toast(error.message);
    toast(on ? `${courseTitle(c)} is open. Set up the weeks on the Course plan tab.` : `${courseTitle(c)} is closed`);
    setReload((x) => x + 1);
  }

  async function saveAccess() {
    setSaving(true);
    try {
      const none = "00000000-0000-0000-0000-000000000000";
      await supabase.from("lesson_access").delete().eq("student_id", id).not("lesson_id", "in", `(${[...la].join(",") || none})`);
      if (la.size) await supabase.from("lesson_access").upsert([...la].map((l) => ({ student_id: id, lesson_id: l })), { ignoreDuplicates: true });
      await supabase.from("material_access").delete().eq("student_id", id).not("material_id", "in", `(${[...ma].join(",") || none})`);
      if (ma.size) await supabase.from("material_access").upsert([...ma].map((m) => ({ student_id: id, material_id: m })), { ignoreDuplicates: true });
      if (allMode !== !!s?.all_materials) {
        const { error } = await supabase.from("profiles").update({ all_materials: allMode }).eq("id", id);
        if (error) throw error;
        setS((x) => (x ? { ...x, all_materials: allMode } : x));
      }
      setDirty(false); toast("Access saved");
    } catch (e: any) { toast(e.message); }
    setSaving(false);
  }

  if (missing) return <div className="empty"><h3>Student not found</h3><p>This student was removed, or is assigned to another teacher.</p><Link to="/students" className="btn sm">← All students</Link></div>;
  if (!s || !work) return <Spinner />;
  const mine = new Set(lessons.map((l) => l.id));
  const docs = [...(work.docs as WritingDoc[])].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at));
  const liveIds = new Set(live.map((d) => d.id));
  const folders = [...new Set(mats.map((m) => m.folder || ""))].sort();
  mats.sort((a, b) => (a.folder || "").localeCompare(b.folder || "") || a.name.localeCompare(b.name, undefined, { numeric: true }));

  const weekOf = (t: string) => { const m = /^W(\d+)\./.exec(t); return m ? +m[1] : 999; };
  const writingLessons = lessons.filter((l) => la.has(l.id))
    .map((l) => ({ l, lt: tasks.filter((t) => t.lesson_id === l.id && t.kind === "writing") }))
    .filter((x) => x.lt.length)
    .sort((a, b) => weekOf(a.l.title) - weekOf(b.l.title) || a.l.title.localeCompare(b.l.title, undefined, { numeric: true }));
  const hasEmail = !!s.email && !s.email.endsWith("@students.julie-ielts.app");
  return (
    <div style={{ maxWidth: 1060 }}>
      <Link to={back} className="small">← {space === "ge" ? "General English students" : "IELTS students"}</Link>
      {live.length > 0 && (
        <Link to={`/writing/${live[0].id}`} className="live-banner"><span className="live-dot" /> {s.full_name?.split(" ")[0] || "The student"} is writing now: <b>{live[0].title}</b> <span className="btn sm fill">Join live</span></Link>
      )}
      <div className="page-head" style={{ marginTop: 10 }}>
        <div className="row" style={{ gap: 20 }}>
          <Avatar p={s} lg />
          <div>
            <div className="eyebrow">Student</div>
            <h1 style={{ margin: "6px 0" }}>{s.full_name || s.username}</h1>
            <div className="row muted small"><span>{hasEmail ? <>Login: <b>{s.email}</b></> : <>Login: <b>{s.username}</b> (old login name)</>}</span>
              <span>· Time zone: <b>{s.timezone ? `${city(s.timezone)} (${offset(s.timezone)})` : "not known yet — set when the student first signs in"}</b>{s.timezone && s.timezone !== myTz() ? ` · now ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: s.timezone })} there` : ""}</span>
              {space !== "ge" && s.target_band && <span>· Target {Number(s.target_band).toFixed(1)}</span>}
              {space !== "ge" && s.current_band && <span>· Latest {Number(s.current_band).toFixed(1)}</span>}</div>
            <div className="row small" style={{ marginTop: 10, gap: 8 }}><span className="muted">Courses:</span><CoursePicker value={courses} onToggle={toggleCourse} /></div>
            <div className="row small" style={{ marginTop: 6, gap: 8 }}>
              <span className="muted">Teacher:</span>
              {me?.is_owner ? (
                <select className="input sm" style={{ width: "auto" }} value={s.teacher_id ?? ""} onChange={async (e) => {
                  const v = e.target.value || null;
                  const { error } = await supabase.from("profiles").update({ teacher_id: v }).eq("id", s.id);
                  if (error) toast(error.message); else { setS({ ...s, teacher_id: v }); toast(v ? "Teacher assigned" : "No teacher assigned"); }
                }}>
                  <option value="">— nobody (only you see this student) —</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name || t.email}{t.id === me.id ? " (you)" : ""}</option>)}
                </select>
              ) : <b>{teachers.find((t) => t.id === s.teacher_id)?.full_name || "—"}</b>}
            </div>
          </div>
        </div>
        <div className="row">
          {hasEmail
            ? <button className="btn quiet sm" onClick={sendLink} title="A one-time link where the student chooses a new password">{Icon.key} Password link</button>
            : <button className="btn quiet sm" onClick={() => setPw(genPassword())}>{Icon.key} New password</button>}
          <button className="btn quiet sm" onClick={() => setEm(hasEmail ? s.email! : "")}>{hasEmail ? "Change email" : "Add email"}</button>
          <HoldButton ms={1500} title={`Hold to delete ${s.full_name || s.username} and all their work`} onConfirm={async () => {
            try { await callAdmin("delete_student", { student_id: s.id }); toast("Student deleted"); nav(back); } catch (e: any) { toast(e.message); }
          }}>{Icon.trash} Hold to delete</HoldButton>
        </div>
      </div>

      <div className="row between" style={{ marginBottom: 20 }}>
        <div className="tabs">
          <button className={tab === "course" ? "on" : ""} onClick={() => setTab("course")}>Course</button>
          <button className={tab === "table" ? "on" : ""} onClick={() => setTab("table")}>Schedule</button>
          <button className={tab === "plan" ? "on" : ""} onClick={() => setTab("plan")}>Course plan</button>
          <button className={tab === "access" ? "on" : ""} onClick={() => setTab("access")}>Access</button>
          <button className={tab === "work" ? "on" : ""} onClick={() => setTab("work")}>Writing</button>
          {space !== "ge" && <button className={tab === "mock" ? "on" : ""} onClick={() => setTab("mock")}>Mock tests{s.mock_enabled ? " ✓" : ""}</button>}
        </div>
        {tab === "access" && !dirty && <span className="muted small">✓ Saved</span>}
      </div>

      {tab === "course" ? <MyCourse key={reload} student={s} /> : tab === "mock" ? <MockList student={s} onChanged={async () => { const { data } = await supabase.from("profiles").select("*").eq("id", s.id).single(); setS(data as Profile); }} /> : tab === "table" ? <ScheduleTable key={reload} student={s} editable /> : tab === "plan" ? <CoursePlan student={s} onChanged={() => setReload((x) => x + 1)} /> : tab === "access" ? (
        <div className="grid g2" style={{ alignItems: "start" }}>
          <div className="card">
            <h3 style={{ marginBottom: 4 }}>Lessons</h3>
            <div className="row between" style={{ marginBottom: 14 }}>
              <p className="muted small" style={{ margin: 0 }}>Ticked lessons appear in the student's sections.</p>
              {lessons.length > 0 && (() => { const allL = lessons.every((l) => la.has(l.id)); return (
                <button className="btn quiet sm" onClick={() => { setLa(allL ? new Set() : new Set(lessons.map((l) => l.id))); if (!allL) { const n = new Set(ma); Object.entries(lessonMats).forEach(([l, ms]) => { if (mine.has(l)) ms.forEach((m) => n.add(m)); }); setMa(n); } setDirty(true); }}>{allL ? "Untick every lesson" : "Open every lesson"}</button>); })()}
            </div>
            {SECTIONS.map((sec) => {
              const ls = lessons.filter((l) => l.section === sec);
              if (!ls.length) return null;
              const all = ls.every((l) => la.has(l.id));
              return (
                <div key={sec} style={{ marginBottom: 14 }}>
                  <div className="row between" style={{ marginBottom: 4 }}>
                    <SectionPill s={sec} />
                    <button className="btn quiet sm" onClick={() => { const n = new Set(la); ls.forEach((l) => (all ? n.delete(l.id) : n.add(l.id))); setLa(n); setDirty(true); }}>{all ? "Untick all" : "Tick all"}</button>
                  </div>
                  {ls.map((l) => (
                    <label key={l.id} className={`check ${la.has(l.id) ? "on" : ""}`}>
                      <input type="checkbox" checked={la.has(l.id)} onChange={(e) => {
                        toggle(la, setLa, l.id);
                        // opening a lesson also opens its attached files
                        if (e.target.checked && lessonMats[l.id]?.length) { const n = new Set(ma); lessonMats[l.id].forEach((m) => n.add(m)); setMa(n); }
                      }} />
                      <span style={{ flex: 1 }}>{l.title}</span><span className="muted small">{fmtDate(l.class_date, false)}</span>
                    </label>
                  ))}
                </div>
              );
            })}
            {!lessons.length && <p className="muted small">No lessons yet.</p>}
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 4 }}>Files & links</h3>
            <div className="tabs sm" style={{ margin: "8px 0 10px" }}>
              <button className={allMode ? "on" : ""} onClick={() => { if (!allMode) { setAllMode(true); setMa(new Set([...ma, ...mats.map((m) => m.id)])); setDirty(true); } }}>All materials</button>
              <button className={!allMode ? "on" : ""} onClick={() => { if (allMode) { setAllMode(false); setDirty(true); } }}>Only chosen</button>
            </div>
            <p className="muted small" style={{ marginBottom: 14 }}>{allMode
              ? <>The student gets <b>every file</b>, including ones you add later. Press <b>Exclude</b> on anything they shouldn't see. · {mats.filter((m) => ma.has(m.id)).length} open, {mats.filter((m) => !ma.has(m.id)).length} excluded</>
              : <>Only ticked materials can be opened by the student — also inside lessons. · {mats.filter((m) => ma.has(m.id)).length} of {mats.length} open</>}</p>
            {folders.map((fo) => {
              const ms = mats.filter((m) => (m.folder || "") === fo);
              const allOn = ms.every((m) => ma.has(m.id));
              const setAll = (on: boolean) => { const n = new Set(ma); ms.forEach((m) => (on ? n.add(m.id) : n.delete(m.id))); setMa(n); setDirty(true); };
              return (
                <div key={fo} style={{ marginBottom: 14 }}>
                  <div className="row between" style={{ margin: "6px 0" }}>
                    <span className="eyebrow">{fo || "Unsorted"}</span>
                    <button className="btn quiet sm" onClick={() => setAll(!allOn)}>{allMode ? (allOn ? "Exclude folder" : "Include folder") : (allOn ? "Untick all" : "Tick all")}</button>
                  </div>
                  {ms.map((m) => allMode ? (
                    <div key={m.id} className={`check ${ma.has(m.id) ? "on" : "excluded"}`}>
                      <FileIcon kind={m.kind} /><span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</span>
                      <button className={`btn sm ${ma.has(m.id) ? "quiet" : ""}`} onClick={() => toggle(ma, setMa, m.id)}>{ma.has(m.id) ? "Exclude" : "Include"}</button>
                    </div>
                  ) : (
                    <label key={m.id} className={`check ${ma.has(m.id) ? "on" : ""}`}>
                      <input type="checkbox" checked={ma.has(m.id)} onChange={() => toggle(ma, setMa, m.id)} />
                      <FileIcon kind={m.kind} /><span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</span>
                    </label>
                  ))}
                </div>
              );
            })}
            {!mats.length && <p className="muted small">The library is empty.</p>}
          </div>
        </div>
      ) : (
        <div className="stack lg">
          <div>
            <h2>Writing tasks by lesson</h2>
            <p className="muted small" style={{ marginBottom: 10 }}>Only lessons that have writing tasks. Other lessons are on the Course tab.</p>
            <div className="list">
              {writingLessons.map(({ l, lt }) => {
                const pr = lessonProgress(lt, work);
                return (
                  <Link key={l.id} to={`/lessons/${l.id}`}>
                    <SectionPill s={l.section} />
                    <span className="grow"><b>{l.title}</b><span className="muted small">{lt.length} writing task{lt.length === 1 ? "" : "s"}{l.class_date ? ` · class ${fmtDate(l.class_date)}` : ""}</span></span>
                    <div style={{ width: 140 }}><div className="progress"><i style={{ width: `${pr.total ? (pr.done / pr.total) * 100 : 0}%` }} /></div></div>
                    <span className="small muted" style={{ width: 70, textAlign: "right" }}>{pr.done}/{pr.total} done</span>
                  </Link>
                );
              })}
              {!writingLessons.length && <div className="muted" style={{ padding: 12 }}>No writing lessons opened yet.</div>}
            </div>
          </div>
          <div>
            <h2>Student's writing</h2>
            <div className="list">
              {docs.map((d) => (
                <Link key={d.id} to={`/writing/${d.id}`}>
                  {Icon.pen}
                  <span className="grow"><b>{d.task_id ? tasks.find((t) => t.id === d.task_id)?.title ?? d.title : d.title}</b>
                    <span className="muted small">{d.word_count} words · updated {fmtDate(d.updated_at)}</span></span>
                  {liveIds.has(d.id) ? <span className="pill live"><span className="live-dot" /> Writing now · join</span>
                    : <span className={`pill ${d.status === "reviewed" ? "ok" : d.status === "submitted" ? "warn" : "ghost"}`}>{d.status === "submitted" ? "To check" : d.status === "reviewed" ? "Checked" : "Draft"}</span>}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "access" && dirty && (
        <div className="sticky-actions">
          <span className="small" style={{ marginRight: "auto", alignSelf: "center" }}><b>Unsaved access changes</b> <span className="muted">— the student sees them after you save</span></span>
          <button className={`btn fill sm ${saving ? "working" : ""}`} disabled={saving} onClick={saveAccess}>{saving ? "Saving…" : "Save access"}</button>
        </div>
      )}
      {em !== null && (
        <Modal title={hasEmail ? "Change email" : "Add the student's email"} onClose={() => setEm(null)}
          foot={<><button className="btn quiet sm" onClick={() => setEm(null)}>Cancel</button>
            <button className="btn fill sm" onClick={async () => {
              try {
                const r = await callAdmin<{ email: string }>("set_email", { student_id: s.id, email: em });
                setS({ ...s, email: r.email }); setEm(null);
                toast(hasEmail ? "Email changed — the student signs in with the new one" : "Email added");
                if (!hasEmail) { const l = await callAdmin<{ token: string; expires: string; email: string }>("student_link", { student_id: s.id }); setInv({ ...l, name: s.full_name, purpose: "invite" }); }
              } catch (e: any) { toast(e.message); }
            }}>Save</button></>}>
          <label className="f">Email<span className="hint">This becomes the student's login{hasEmail ? "" : ". The old login name stops working; you'll get a link for them to choose a password"}.</span>
            <input className="input" type="email" value={em} onChange={(e) => setEm(e.target.value)} /></label>
        </Modal>
      )}
      {inv && (
        <Modal title={inv.purpose === "invite" ? "Link to set a password" : "Link for a new password"} onClose={() => setInv(null)}
          foot={<button className="btn fill sm" onClick={() => setInv(null)}>Done</button>}>
          <InviteBox invite={inv} />
        </Modal>
      )}
      {pw !== null && (
        <Modal title="Set a new password" onClose={() => setPw(null)}
          foot={<><button className="btn quiet sm" onClick={() => setPw(null)}>Cancel</button>
            <button className="btn fill sm" onClick={async () => {
              try { await callAdmin("set_password", { student_id: s.id, password: pw }); navigator.clipboard?.writeText(`Login: ${s.username}\nPassword: ${pw}`); toast("Password changed and copied"); setPw(null); }
              catch (e: any) { toast(e.message); }
            }}>Save password</button></>}>
          <label className="f">New password for {s.username}<input className="input" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        </Modal>
      )}
    </div>
  );
}
