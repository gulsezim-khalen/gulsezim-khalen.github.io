import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MARK_COLS, markOf, scoreText } from "../lib/marks";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { Task, WritingDoc } from "../lib/types";
import { Empty, Icon, Spinner, fmtDate, useToast } from "../components/ui";
import { createNotebook } from "../lib/notebook";

export function MyWriting() {
  const { profile } = useAuth();
  const toast = useToast();
  const [docs, setDocs] = useState<WritingDoc[] | null>(null);
  const [tasks, setTasks] = useState<Record<string, Task>>({});
  useEffect(() => {
    if (!profile) return;
    Promise.all([
      supabase.from("writing_docs").select("id,task_id,mock_id,title,status,word_count,updated_at,submitted_at").eq("student_id", profile.id).order("updated_at", { ascending: false }),
      supabase.from("tasks").select("*"),
    ]).then(([d, t]) => {
      setDocs((d.data ?? []) as WritingDoc[]);
      const m: Record<string, Task> = {}; (t.data ?? []).forEach((x: any) => (m[x.id] = x)); setTasks(m);
    });
  }, [profile]);
  if (!docs) return <Spinner />;
  const notebooks = docs.filter((d: any) => !d.task_id && !d.mock_id);
  const rest = docs.filter((d: any) => d.task_id || d.mock_id);
  const status = (d: WritingDoc) => <span className={`pill ${d.status === "reviewed" ? "ok" : d.status === "submitted" ? "warn" : "ghost"}`}>{d.status === "reviewed" ? "Checked" : d.status === "submitted" ? "Submitted" : "Draft"}</span>;
  async function add() {
    try { const id = await createNotebook(profile!.id); location.hash = `#/writing/${id}`; } catch (e: any) { toast(e.message); }
  }
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head"><div><div className="eyebrow">Notebooks</div><h1>My <em>writing</em></h1>
        <p className="lede">Your personal notebook and every writing task. Your teacher sees what you write in real time.</p></div></div>
      <div className="row between" style={{ alignItems: "baseline" }}>
        <h2>My notebooks</h2>
        <button className="btn fill sm" onClick={add}>{Icon.plus} New notebook</button>
      </div>
      <p className="muted small" style={{ margin: "-4px 0 12px" }}>Practise freely — a new notebook for every piece of writing. Your teacher can see it and help live, and you can send it for checking.</p>
      {notebooks.length === 0 ? <Empty title="No notebooks yet">Press “New notebook” to start writing.</Empty> : (
        <div className="list" style={{ marginBottom: 30 }}>{notebooks.map((d) => (
          <Link key={d.id} to={`/writing/${d.id}`}>
            {Icon.pen}
            <span className="grow"><b>{d.title}</b><span className="muted small">{d.word_count ?? 0} words · {fmtDate(d.updated_at)}</span></span>
            {status(d)}
          </Link>
        ))}</div>
      )}
      <h2>Writing tasks</h2>
      {rest.length === 0 ? <Empty title="No writing tasks yet">They appear when you start a writing task in a lesson.</Empty> : (
        <div className="list">{rest.map((d) => (
          <Link key={d.id} to={`/writing/${d.id}`}>
            {Icon.pen}
            <span className="grow"><b>{(d.task_id && tasks[d.task_id]?.title) || d.title}</b><span className="muted small">{d.word_count} words · {fmtDate(d.updated_at)}</span></span>
            <span className={`pill ${d.status === "reviewed" ? "ok" : d.status === "submitted" ? "warn" : "ghost"}`}>{d.status === "reviewed" ? "Checked" : d.status === "submitted" ? "Submitted" : "Draft"}</span>
          </Link>
        ))}</div>
      )}
    </div>
  );
}

function OverTime({ title, values, ticks, y }: { title: string; values: number[]; ticks: number[]; y: (v: number) => number }) {
  if (values.length < 2) return null;
  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div className="small muted" style={{ marginBottom: 10 }}>{title}</div>
      <svg viewBox={`0 0 ${(values.length - 1) * 80 + 40} 130`} style={{ width: "100%", height: 140 }}>
        {ticks.map((b) => <g key={b}><line x1="20" x2="100%" y1={y(b)} y2={y(b)} stroke="var(--line)" /><text x="0" y={y(b) + 4} fontSize="10" fill="#7d6e89">{b}</text></g>)}
        <polyline fill="none" stroke="var(--magenta)" strokeWidth="2.5" points={values.map((b, i) => `${30 + i * 80},${y(b)}`).join(" ")} />
        {values.map((b, i) => <circle key={i} cx={30 + i * 80} cy={y(b)} r="5" fill="var(--plum)" />)}
      </svg>
    </div>
  );
}

export function Results() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    supabase.from("writing_reviews").select(`doc_id,${MARK_COLS},feedback,published_at, writing_docs(title,task_id)`).eq("published", true).order("published_at", { ascending: false })
      .then(({ data }) => setRows(data ?? []));
  }, []);
  if (!rows) return <Spinner />;
  const old = [...rows].reverse();
  const bands = old.filter((r) => r.band != null).map((r) => Number(r.band));
  const marks = old.map((r) => markOf(r)).filter((m): m is number => m != null);
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head"><div><div className="eyebrow">Feedback</div><h1>My <em>results</em></h1>
        <p className="lede">Every checked piece of writing, with your result and your teacher's corrections.</p></div></div>
      <OverTime title={marks.length > 1 ? "IELTS band over time" : "Band over time"} values={bands} ticks={[5, 6, 7, 8, 9]} y={(b) => 120 - (b - 4) * 22} />
      <OverTime title="Mark over time" values={marks} ticks={[1, 2, 3, 4, 5]} y={(m) => 120 - (m - 1) * 26} />
      {rows.length === 0 ? <Empty title="No checked work yet">When your teacher checks your writing, it shows up here.</Empty> : (
        <div className="list">{rows.map((r) => (
          <Link key={r.doc_id} to={`/writing/${r.doc_id}`}>
            <span className="band sm">{scoreText(r)}</span>
            <span className="grow"><b>{r.writing_docs?.title}</b><span className="muted small">{fmtDate(r.published_at)} · {(r.feedback || "").slice(0, 90)}</span></span>
            {Icon.eye}
          </Link>
        ))}</div>
      )}
    </div>
  );
}
