import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { SECTIONS, type Lesson } from "../lib/types";
import { loadProgram, type ProgramWeek } from "../lib/program";
import { testForWeek } from "../lib/practice";
import { Icon, SectionPill, Spinner, sectionIcon, useToast } from "../components/ui";

/** The course programme: which lessons every student gets in week 1, 2, 3… */
export default function Program() {
  const toast = useToast();
  const [prog, setProg] = useState<ProgramWeek[] | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [weeks, setWeeks] = useState(12);

  async function load() {
    const [p, l] = await Promise.all([loadProgram(), supabase.from("lessons").select("*").order("created_at")]);
    setProg(p); setLessons((l.data ?? []) as Lesson[]);
    setWeeks((w) => Math.max(w, ...p.map((x) => x.week)));
  }
  useEffect(() => { load(); }, []);

  async function add(week: number, lessonId: string) {
    if (!lessonId) return;
    const pos = (prog ?? []).filter((p) => p.week === week).length;
    const { error } = await supabase.from("program_weeks").insert({ week, lesson_id: lessonId, position: pos });
    if (error) return toast(error.message);
    load();
  }
  async function remove(p: ProgramWeek) {
    await supabase.from("program_weeks").delete().eq("week", p.week).eq("lesson_id", p.lesson_id);
    load();
  }
  async function move(week: number, i: number, d: number) {
    const items = (prog ?? []).filter((p) => p.week === week);
    const j = i + d; if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    await Promise.all(items.map((p, k) => supabase.from("program_weeks").update({ position: k }).eq("week", week).eq("lesson_id", p.lesson_id)));
    load();
  }

  if (!prog) return <Spinner />;
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  return (
    <div style={{ maxWidth: 980 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Course programme</div>
          <h1>Weekly <em>programme</em></h1>
          <p className="lede">The lessons every student does each week: Vocabulary and Grammar before speaking class, a Writing essay before class, and Cambridge Reading & Listening practice (added automatically). Open it to a student on their Course plan.</p>
        </div>
        <button className="btn" onClick={() => setWeeks(weeks + 1)}>{Icon.plus} Add week</button>
      </div>
      <div className="stack">
        {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => {
          const items = prog.filter((p) => p.week === w);
          const ct = testForWeek(w);
          return (
            <div key={w} className="card">
              <div className="row between" style={{ marginBottom: 10 }}>
                <h3>Week {w}</h3>
                <span className="muted small">{items.length} lesson{items.length === 1 ? "" : "s"} + Cambridge {ct.book} Test {ct.test} Reading & Listening</span>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {items.map((p, i) => {
                  const l = lessonMap.get(p.lesson_id);
                  if (!l) return null;
                  return (
                    <div key={p.lesson_id} className="course-item">
                      <span className={`ci-icon ${l.section}`}>{sectionIcon[l.section]}</span>
                      <div className="grow"><b>{l.title}</b><span className="muted small">{l.section}{l.topic ? ` · ${l.topic}` : ""}</span></div>
                      <Link className="icon-btn" to={`/lessons/${l.id}/edit`} title="Edit lesson">{Icon.edit}</Link>
                      <button className="icon-btn" onClick={() => move(w, i, -1)}>{Icon.up}</button>
                      <button className="icon-btn" onClick={() => move(w, i, 1)}>{Icon.down}</button>
                      <button className="icon-btn danger" onClick={() => remove(p)}>{Icon.x}</button>
                    </div>
                  );
                })}
                <select className="input" value="" onChange={(e) => add(w, e.target.value)}>
                  <option value="">+ Add a lesson to week {w}</option>
                  {SECTIONS.map((s) => {
                    const ls = lessons.filter((l) => l.section === s && !items.some((p) => p.lesson_id === l.id));
                    return ls.length ? <optgroup key={s} label={s}>{ls.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</optgroup> : null;
                  })}
                </select>
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small" style={{ marginTop: 16 }}><SectionPill s="Reading" /> <SectionPill s="Listening" /> Cambridge practice goes in order: week 1 = Cambridge 10 Test 1, week 5 = Cambridge 11 Test 1, … up to Cambridge 21.</p>
    </div>
  );
}
