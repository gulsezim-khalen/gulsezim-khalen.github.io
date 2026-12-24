import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { SECTIONS, type Lesson, type Section } from "../lib/types";
import { loadProgram } from "../lib/program";
import { courseTitle, type CourseId } from "../lib/courses";
import { lastLevel, type Space } from "../lib/space";
import { LevelTabs } from "../components/CourseTabs";
import { testForWeek } from "../lib/practice";
import { useUnsavedGuard } from "../lib/unsaved";
import { fuzzyMatch } from "../lib/fuzzy";
import { HoldButton, Icon, Modal, SectionPill, Spinner, sectionIcon, useToast } from "../components/ui";

type Draft = string[][]; // draft[weekIndex] = lesson ids in order

const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const same = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b);

/** The course programme: which lessons every student gets in week 1, 2, 3… Edited as a draft, then saved. */
export default function Program({ space = "ielts" }: { space?: Space }) {
  const toast = useToast();
  const [course, setCourse] = useState<CourseId>(space === "ge" ? lastLevel : "ielts");
  const ielts = course === "ielts";
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [picker, setPicker] = useState<number | null>(null);      // week index the lesson picker is open for
  const [askDelete, setAskDelete] = useState<number | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ w: number; i: number } | null>(null);       // the lesson being dragged
  const [over, setOver] = useState<{ w: number; i: number } | null>(null); // where it would land
  const refs = useRef<Record<number, HTMLDivElement | null>>({});

  async function load() {
    const [p, l] = await Promise.all([loadProgram(course), supabase.from("lessons").select("*").eq("course", course)]);
    const n = Math.max(1, ...p.map((x) => x.week));
    const d: Draft = Array.from({ length: n }, (_, i) => p.filter((x) => x.week === i + 1).sort((a, b) => a.position - b.position).map((x) => x.lesson_id));
    setSaved(d); setDraft(d.map((w) => [...w])); setLessons((l.data ?? []) as Lesson[]);
  }
  useEffect(() => { setSaved(null); setDraft(null); load(); }, [course]);

  const dirty = !!saved && !!draft && !same(saved, draft);
  useUnsavedGuard(dirty);
  const lessonMap = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);
  const weekOf = useMemo(() => {
    const m = new Map<string, number>();
    (draft ?? []).forEach((w, i) => w.forEach((id) => m.set(id, i + 1)));
    return m;
  }, [draft]);

  if (!draft || !saved) return <Spinner />;
  const edit = (fn: (d: Draft) => void) => setDraft((cur) => { const d = (cur ?? []).map((w) => [...w]); fn(d); return d; });

  function addWeek() {
    const n = draft!.length;
    edit((d) => d.push([]));
    setFlash(n);
    toast(`Week ${n + 1} added — add lessons to it, then press Save`);
    setTimeout(() => refs.current[n]?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    setTimeout(() => setFlash(null), 2400);
  }
  function deleteWeek(i: number) {
    edit((d) => d.splice(i, 1));
    setAskDelete(null);
    toast(`Week ${i + 1} removed — the weeks after it moved up. Press Save to keep this`);
  }
  function move(w: number, i: number, dir: number) {
    edit((d) => { const j = i + dir; if (j < 0 || j >= d[w].length) return; [d[w][i], d[w][j]] = [d[w][j], d[w][i]]; });
  }
  /** Drag a lesson onto another place in the same or another week. */
  function drop(w: number, i: number) {
    const from = drag.current; drag.current = null; setOver(null);
    if (!from) return;
    edit((d) => {
      const [id] = d[from.w].splice(from.i, 1);
      let at = i; if (from.w === w && from.i < i) at -= 1;
      d[w].splice(Math.max(0, Math.min(at, d[w].length)), 0, id);
    });
  }
  async function save() {
    setBusy(true);
    const items = draft!.flatMap((w, i) => w.map((lesson_id, position) => ({ week: i + 1, lesson_id, position })));
    const { error } = await supabase.rpc("save_course_program", { p_course: course, items });
    setBusy(false);
    if (error) return toast(error.message);
    setSaved(draft!.map((w) => [...w]));
    toast("Programme saved");
  }

  return (
    <div style={{ maxWidth: 980, paddingBottom: dirty ? 90 : 0 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">{courseTitle(course)}</div>
          <h1>Weekly <em>programme</em></h1>
          <p className="lede">The lessons every student does each week. Change it here, then press <b>Save</b>.{ielts && " Cambridge Reading & Listening practice is added to every week automatically."} Open the programme to a student on their Course plan.</p>
        </div>
        <button className="btn" onClick={addWeek}>{Icon.plus} Add week</button>
      </div>

      {space === "ge" && <div style={{ marginBottom: 20 }}><LevelTabs value={course} onChange={(c) => { if (!dirty || confirm("Leave without saving the changes in this programme?")) setCourse(c); }} /></div>}

      <div className="stack">
        {draft.map((ids, w) => {
          const ct = testForWeek(w + 1);
          return (
            <div key={w} ref={(el) => { refs.current[w] = el; }} className={`card prog-week ${flash === w ? "flash" : ""}`}>
              <div className="row between" style={{ marginBottom: 10 }}>
                <h3>Week {w + 1}</h3>
                <div className="row" style={{ gap: 8 }}>
                  <span className="muted small">{ids.length} lesson{ids.length === 1 ? "" : "s"}{ielts && ` + Cambridge ${ct.book} Test ${ct.test} Reading & Listening`}</span>
                  <HoldButton className="icon" title={`Hold to delete week ${w + 1} (lessons stay in the library)`} onConfirm={() => deleteWeek(w)}>{Icon.trash}</HoldButton>
                </div>
              </div>
              <div className={`stack ${over?.w === w && over.i === ids.length ? "drop-end" : ""}`} style={{ gap: 6 }}
                onDragOver={(e) => { if (!drag.current) return; e.preventDefault(); if (e.target === e.currentTarget) setOver({ w, i: ids.length }); }}
                onDrop={(e) => { e.preventDefault(); drop(w, over?.w === w ? over.i : ids.length); }}>
                {ids.length === 0 && <div className="muted small" style={{ padding: "6px 2px" }}>No lessons yet.</div>}
                {ids.map((id, i) => {
                  const l = lessonMap.get(id);
                  if (!l) return null;
                  return (
                    <div key={id} className={`course-item sec-${l.section} ${over?.w === w && over.i === i ? "drop-before" : ""}`} draggable
                      title="Drag to move it to another place or week"
                      onDragStart={(e) => { drag.current = { w, i }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); (e.currentTarget as HTMLElement).classList.add("lift"); setTimeout(() => (e.target as HTMLElement).classList.add("dragging"), 0); }}
                      onDragEnd={(e) => { (e.currentTarget as HTMLElement).classList.remove("dragging", "lift"); drag.current = null; setOver(null); }}
                      onDragOver={(e) => { if (!drag.current) return; e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setOver({ w, i: e.clientY < r.top + r.height / 2 ? i : i + 1 }); }}
                      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(w, over?.w === w ? over.i : i); }}>
                      <span className="drag-handle" aria-hidden="true">⋮⋮</span>
                      <span className={`ci-icon ${l.section}`}>{sectionIcon[l.section]}</span>
                      <div className="grow"><b>{l.title}</b><span className="muted small">{l.section}{l.topic ? ` · ${l.topic}` : ""}</span></div>
                      <Link className="icon-btn" to={`/lessons/${l.id}/edit`} title="Edit lesson">{Icon.edit}</Link>
                      <button className="icon-btn" title="Move up" onClick={() => move(w, i, -1)}>{Icon.up}</button>
                      <button className="icon-btn" title="Move down" onClick={() => move(w, i, 1)}>{Icon.down}</button>
                      <button className="icon-btn danger" title="Remove from this week" onClick={(e) => { (e.currentTarget as HTMLElement).closest(".course-item")?.classList.add("collapse-out"); setTimeout(() => edit((d) => d[w].splice(i, 1)), 260); }}>{Icon.x}</button>
                    </div>
                  );
                })}
                <button className="add-lessons" onClick={() => setPicker(w)}>{Icon.plus} Add lessons to week {w + 1}</button>
              </div>
            </div>
          );
        })}
      </div>
      {ielts && <p className="muted small" style={{ marginTop: 16 }}><SectionPill s="Reading" /> <SectionPill s="Listening" /> Cambridge practice goes in order: week 1 = Cambridge 10 Test 1, week 5 = Cambridge 11 Test 1, … up to Cambridge 21.</p>}

      {dirty && (
        <div className="save-bar">
          <span><b>Unsaved changes</b> <span className="muted small">— students get the new programme only after you save</span></span>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn quiet sm" onClick={() => setDraft(saved.map((x) => [...x]))}>Reset changes</button>
            <button className={`btn fill sm ${busy ? "working" : ""}`} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save programme"}</button>
          </div>
        </div>
      )}

      {askDelete != null && (
        <Modal title={`Delete week ${askDelete + 1}?`} onClose={() => setAskDelete(null)}
          foot={<><button className="btn quiet sm" onClick={() => setAskDelete(null)}>Cancel</button><button className="btn fill sm" onClick={() => deleteWeek(askDelete)}>Delete week</button></>}>
          <p style={{ margin: 0 }}>The {draft[askDelete].length} lesson(s) of week {askDelete + 1} leave the programme (the lessons themselves are not deleted), and the following weeks move up by one. Nothing changes until you press Save.</p>
        </Modal>
      )}

      {picker != null && (
        <LessonPicker week={picker + 1} lessons={lessons} taken={draft[picker]} weekOf={weekOf}
          onClose={() => setPicker(null)}
          onAdd={(ids) => { edit((d) => d[picker].push(...ids)); setPicker(null); toast(`${ids.length} lesson${ids.length === 1 ? "" : "s"} added to week ${picker + 1} — press Save to keep`); }} />
      )}
    </div>
  );
}

/** A visual lesson picker: filter by section, search, tick several lessons, add them at once. */
function LessonPicker({ week, lessons, taken, weekOf, onClose, onAdd }: {
  week: number; lessons: Lesson[]; taken: string[]; weekOf: Map<string, number>; onClose: () => void; onAdd: (ids: string[]) => void;
}) {
  const [sec, setSec] = useState<Section | "All">("All");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const list = lessons
    .filter((l) => !taken.includes(l.id) && (sec === "All" || l.section === sec) && (!q || fuzzyMatch(q, `${l.title} ${l.topic ?? ""} ${l.section}`)))
    .sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || natural(a.title, b.title));
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <Modal wide title={`Add lessons to week ${week}`} onClose={onClose}
      foot={<><span className="muted small" style={{ marginRight: "auto" }}>{sel.length ? `${sel.length} selected` : "Tick the lessons you want"}</span>
        <button className="btn quiet sm" onClick={onClose}>Cancel</button>
        <button className="btn fill sm" disabled={!sel.length} onClick={() => onAdd(sel)}>Add {sel.length || ""} lesson{sel.length === 1 ? "" : "s"}</button></>}>
      <div className="row between" style={{ gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <div className="tabs sm">{(["All", ...SECTIONS] as const).map((s) => <button key={s} className={sec === s ? "on" : ""} onClick={() => setSec(s)}>{s}</button>)}</div>
        <input className="input" style={{ width: 220 }} placeholder="Search lessons…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {list.length === 0 ? <p className="muted pick-empty">No lessons match.</p> : (
        <div className="pick-grid">
          {list.map((l) => {
            const on = sel.includes(l.id);
            const w = weekOf.get(l.id);
            return (
              <button key={l.id} className={`pick-card sec-${l.section} ${on ? "on" : ""}`} onClick={() => toggle(l.id)}>
                <span className="pick-check">{on ? "✓" : ""}</span>
                <SectionPill s={l.section} />
                <b>{l.title}</b>
                <span className="muted small">{l.topic || " "}{w ? ` · now in week ${w}` : ""}</span>
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
