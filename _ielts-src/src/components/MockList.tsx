import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { MockTest, Profile } from "../lib/types";
import { BOOKS } from "../lib/practice";
import { TaskImagesEditor } from "./TaskImages";
import { Empty, Icon, Modal, Spinner, fmtDate, useToast } from "./ui";

export const MOCK_DEFAULTS = {
  task1: "The chart below shows information about … Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
  task2: "Some people believe that governments should invest more in public transport than in building new roads. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
  part1: ["Let's talk about where you live. Do you live in a house or an apartment?", "What do you like most about your neighbourhood?", "Do you prefer spending your free time at home or outside? Why?", "How often do you use public transport?"],
  part2: "Describe a place in your city where you like to spend time.\nYou should say:\n• where it is\n• how often you go there\n• what you do there\nand explain why you like this place.",
  part3: ["Why do some people prefer living in big cities?", "How could cities be made more pleasant for families with children?", "Do you think public spaces in cities will change in the future? How?"],
};

/** Teacher: turn paid mock tests on for a student and create / open their mock tests. */
export default function MockList({ student, onChanged }: { student: Profile; onChanged: () => void }) {
  const [mocks, setMocks] = useState<MockTest[] | null>(null);

  const load = () => supabase.from("mock_tests").select("*").eq("student_id", student.id).order("created_at", { ascending: false })
    .then(({ data }) => setMocks((data ?? []) as MockTest[]));
  useEffect(() => { load(); }, [student.id]);

  const [open, setOpen] = useState(false);

  if (!mocks) return <Spinner />;
  return (
    <div className="stack lg">
      <div className="card row between">
        <div>
          <h3>Monthly mock tests</h3>
          <p className="muted small">A paid extra. When it's on, the student sees the “Mock tests” page. Listening & Reading are done on engnovate.com, Writing and Speaking on the platform and checked by you.</p>
        </div>
        <label className={`check ${student.mock_enabled ? "on" : ""}`}>
          <input type="checkbox" checked={student.mock_enabled} onChange={async (e) => {
            await supabase.from("profiles").update({ mock_enabled: e.target.checked }).eq("id", student.id); onChanged();
          }} /> <b>Mock tests {student.mock_enabled ? "on (paid)" : "off"}</b>
        </label>
      </div>
      <div className="row between">
        <h2 style={{ margin: 0 }}>Mock tests</h2>
        <button className="btn fill" disabled={!student.mock_enabled} onClick={() => setOpen(true)}>{Icon.plus} New mock test</button>
      </div>
      {mocks.length === 0 ? <Empty title="No mock tests yet">{student.mock_enabled ? "Create the first one — usually one month after the course starts." : "Turn mock tests on first."}</Empty> : (
        <div className="list">{mocks.map((m) => (
          <Link key={m.id} to={`/mock/${m.id}`}>
            <span className="grow"><b>{m.title}</b><span className="muted small">{fmtDate(m.scheduled_at)} · {m.status === "open" ? "In progress" : m.status === "submitted" ? "Submitted — to check" : "Checked"}</span></span>
            {m.overall_band != null && <span className="band sm">{Number(m.overall_band).toFixed(1)}</span>}
            <span className={`pill ${m.status === "graded" ? "ok" : m.status === "submitted" ? "warn" : "ghost"}`}>{m.status}</span>
          </Link>
        ))}</div>
      )}

      {open && <NewMockModal students={[student]} preselect={[student.id]} onClose={() => setOpen(false)} onCreated={() => { setOpen(false); load(); }} />}
    </div>
  );
}


/** Create a mock test for one or more students; it opens for each of them at once (mock tests are turned on for them). */
/** Open a mock test (a set) to a student: their own copy with two writing documents; mock tests are turned on for them. */
export async function openMockFor(set: any, sid: string) {
  await supabase.from("profiles").update({ mock_enabled: true }).eq("id", sid);
  const { data: m, error } = await supabase.from("mock_tests").insert({
    student_id: sid, set_id: set.id ?? null, title: set.title, scheduled_at: set.scheduled_at,
    listening_book: set.listening_book, listening_test: set.listening_test, reading_book: set.reading_book, reading_test: set.reading_test,
    task1_prompt: set.task1_prompt, task1_images: set.task1_images ?? [], task2_prompt: set.task2_prompt,
    speaking_part1: set.speaking_part1, speaking_part2: set.speaking_part2, speaking_part3: set.speaking_part3,
  }).select().single();
  if (error || !m) throw error ?? new Error("Error");
  const { data: docs } = await supabase.from("writing_docs").insert([
    { student_id: sid, mock_id: m.id, title: `${set.title} · Writing Task 1` },
    { student_id: sid, mock_id: m.id, title: `${set.title} · Writing Task 2` },
  ]).select();
  if (docs?.length === 2) await supabase.from("mock_tests").update({ task1_doc: docs[0].id, task2_doc: docs[1].id }).eq("id", m.id);
}

/** Students to choose from, compact and with "select all". */
export function StudentPicker({ students, value, onChange, disabled = [] }: { students: Profile[]; value: string[]; onChange: (v: string[]) => void; disabled?: string[] }) {
  const free = students.filter((s) => !disabled.includes(s.id));
  const all = free.length > 0 && free.every((s) => value.includes(s.id));
  return (
    <div className="stack" style={{ gap: 8 }}>
      {free.length > 1 && <label className="check small"><input type="checkbox" checked={all} onChange={(e) => onChange(e.target.checked ? free.map((s) => s.id) : [])} /> Select all</label>}
      <div className="pick-chips">
        {students.map((st) => {
          const off = disabled.includes(st.id), on = value.includes(st.id);
          return (
            <button key={st.id} type="button" disabled={off} className={`pick ${on ? "on" : ""}`} title={off ? "Already has access" : ""}
              onClick={() => onChange(on ? value.filter((x) => x !== st.id) : [...value, st.id])}>
              {on || off ? "✓ " : ""}{st.full_name || st.username}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function NewMockModal({ students, preselect = [], onClose, onCreated, asSet = false }: { students: Profile[]; preselect?: string[]; onClose: () => void; onCreated: () => void; asSet?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [who, setWho] = useState<string[]>(preselect);
  const [form, setForm] = useState<any>(null);
  useEffect(() => {
    // Mock tests use Cambridge tests from the end (21, 20…) so they don't repeat the weekly practice (which starts at 10).
    (async () => {
      let n = 0;
      if (preselect.length) {
        const { data } = await supabase.from("mock_tests").select("student_id").in("student_id", preselect);
        const c: Record<string, number> = {}; (data ?? []).forEach((r: any) => (c[r.student_id] = (c[r.student_id] ?? 0) + 1));
        n = Math.max(0, ...Object.values(c));
      }
      const i = n * 2;
      const pick = (k: number) => ({ book: 21 - Math.floor(k / 4), test: 4 - (k % 4) });
      const d = new Date(); d.setDate(d.getDate() + 7); d.setHours(10, 0, 0, 0);
      const pad = (x: number) => String(x).padStart(2, "0");
      setForm({
        title: `Mock test ${n + 1}`, date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:00`,
        lb: pick(i).book, lt: pick(i).test, rb: pick(i + 1).book, rt: pick(i + 1).test,
        task1: MOCK_DEFAULTS.task1, images: [] as string[], task2: MOCK_DEFAULTS.task2,
        part1: MOCK_DEFAULTS.part1.join("\n"), part2: MOCK_DEFAULTS.part2, part3: MOCK_DEFAULTS.part3.join("\n"),
      });
    })();
  }, []);

  async function create() {
    const fields = {
      title: form.title, scheduled_at: form.date ? new Date(form.date).toISOString() : null,
      listening_book: form.lb, listening_test: form.lt, reading_book: form.rb, reading_test: form.rt,
      task1_prompt: form.task1, task1_images: form.images, task2_prompt: form.task2,
      speaking_part1: form.part1.split("\n").map((x: string) => x.trim()).filter(Boolean), speaking_part2: form.part2,
      speaking_part3: form.part3.split("\n").map((x: string) => x.trim()).filter(Boolean),
    };
    if (asSet) {
      setBusy(true);
      const { data: set, error } = await supabase.from("mock_sets").insert(fields).select().single();
      if (error || !set) { setBusy(false); return toast(error?.message ?? "Error"); }
      try { for (const sid of who) await openMockFor(set, sid); } catch (e: any) { setBusy(false); return toast(e.message); }
      setBusy(false); toast(who.length ? `Mock test created and opened to ${who.length} ${who.length === 1 ? "student" : "students"}` : "Mock test created — now add access for students");
      onCreated(); return;
    }
    if (!who.length) return toast("Choose at least one student");
    setBusy(true);
    for (const sid of who) {
      await supabase.from("profiles").update({ mock_enabled: true }).eq("id", sid);
      const { data: m, error } = await supabase.from("mock_tests").insert({
        student_id: sid, title: form.title, scheduled_at: form.date ? new Date(form.date).toISOString() : null,
        listening_book: form.lb, listening_test: form.lt, reading_book: form.rb, reading_test: form.rt,
        task1_prompt: form.task1, task1_images: form.images, task2_prompt: form.task2,
        speaking_part1: form.part1.split("\n").map((x: string) => x.trim()).filter(Boolean), speaking_part2: form.part2,
        speaking_part3: form.part3.split("\n").map((x: string) => x.trim()).filter(Boolean),
      }).select().single();
      if (error || !m) { setBusy(false); return toast(error?.message ?? "Error"); }
      const { data: docs } = await supabase.from("writing_docs").insert([
        { student_id: sid, mock_id: m.id, title: `${form.title} · Writing Task 1` },
        { student_id: sid, mock_id: m.id, title: `${form.title} · Writing Task 2` },
      ]).select();
      if (docs?.length === 2) await supabase.from("mock_tests").update({ task1_doc: docs[0].id, task2_doc: docs[1].id }).eq("id", m.id);
    }
    setBusy(false);
    toast(who.length === 1 ? "Mock test created — the student can see it now" : `Mock test created for ${who.length} students`);
    onCreated();
  }

  return (
    <Modal title="New mock test" onClose={onClose}
      foot={<><button className="btn quiet sm" onClick={onClose}>Cancel</button><button className="btn fill sm" disabled={busy || !form} onClick={create}>{busy ? "Creating…" : who.length > 1 ? `Create for ${who.length} students` : "Create"}</button></>}>
      {!form ? <Spinner /> : (
        <div className="stack">
          {(asSet || students.length > 1) && students.length > 0 && (
            <div className="f" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 11, letterSpacing: ".16em", textTransform: "uppercase", fontWeight: 700, color: "var(--ink-2)" }}>Open for {asSet && <span className="muted" style={{ textTransform: "none", letterSpacing: 0, fontWeight: 500 }}>(optional — you can add access later)</span>}</span>
              <StudentPicker students={students} value={who} onChange={setWho} />
            </div>
          )}
          <div className="grid g2">
            <label className="f">Title<input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label className="f">Date<input className="input" type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          </div>
          <div className="grid g2">
            <label className="f">Listening (Cambridge)
              <div className="row"><select className="input" value={form.lb} onChange={(e) => setForm({ ...form, lb: +e.target.value })}>{BOOKS.map((b) => <option key={b} value={b}>Cambridge {b}</option>)}</select>
                <select className="input" value={form.lt} onChange={(e) => setForm({ ...form, lt: +e.target.value })}>{[1, 2, 3, 4].map((t) => <option key={t} value={t}>Test {t}</option>)}</select></div></label>
            <label className="f">Reading (Cambridge)
              <div className="row"><select className="input" value={form.rb} onChange={(e) => setForm({ ...form, rb: +e.target.value })}>{BOOKS.map((b) => <option key={b} value={b}>Cambridge {b}</option>)}</select>
                <select className="input" value={form.rt} onChange={(e) => setForm({ ...form, rt: +e.target.value })}>{[1, 2, 3, 4].map((t) => <option key={t} value={t}>Test {t}</option>)}</select></div></label>
          </div>
          <label className="f">Writing Task 1<textarea className="input" value={form.task1} onChange={(e) => setForm({ ...form, task1: e.target.value })} /></label>
          <TaskImagesEditor paths={form.images} onChange={(images) => setForm({ ...form, images })} />
          <label className="f">Writing Task 2<textarea className="input" value={form.task2} onChange={(e) => setForm({ ...form, task2: e.target.value })} /></label>
          <label className="f">Speaking Part 1<span className="hint">One question per line</span><textarea className="input" value={form.part1} onChange={(e) => setForm({ ...form, part1: e.target.value })} /></label>
          <label className="f">Speaking Part 2 — cue card<textarea className="input" style={{ minHeight: 120 }} value={form.part2} onChange={(e) => setForm({ ...form, part2: e.target.value })} /></label>
          <label className="f">Speaking Part 3<span className="hint">One question per line</span><textarea className="input" value={form.part3} onChange={(e) => setForm({ ...form, part3: e.target.value })} /></label>
        </div>
      )}
    </Modal>
  );
}
