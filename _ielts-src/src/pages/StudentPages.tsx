import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

export function Results() {
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    supabase.from("writing_reviews").select("doc_id,band,feedback,published_at, writing_docs(title,task_id)").eq("published", true).order("published_at", { ascending: false })
      .then(({ data }) => setRows(data ?? []));
  }, []);
  if (!rows) return <Spinner />;
  const bands = rows.map((r) => Number(r.band)).filter(Boolean).reverse();
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head"><div><div className="eyebrow">Feedback</div><h1>My <em>results</em></h1>
        <p className="lede">Every checked piece of writing, with your band and your teacher's corrections.</p></div></div>
      {bands.length > 1 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="small muted" style={{ marginBottom: 10 }}>Band over time</div>
          <svg viewBox={`0 0 ${Math.max(1, bands.length - 1) * 80 + 40} 130`} style={{ width: "100%", height: 140 }}>
            {[5, 6, 7, 8, 9].map((b) => <g key={b}><line x1="20" x2="100%" y1={120 - (b - 4) * 22} y2={120 - (b - 4) * 22} stroke="var(--line)" /><text x="0" y={124 - (b - 4) * 22} fontSize="10" fill="#7d6e89">{b}</text></g>)}
            <polyline fill="none" stroke="#b2328f" strokeWidth="2.5" points={bands.map((b, i) => `${30 + i * 80},${120 - (b - 4) * 22}`).join(" ")} />
            {bands.map((b, i) => <circle key={i} cx={30 + i * 80} cy={120 - (b - 4) * 22} r="5" fill="#5b2384" />)}
          </svg>
        </div>
      )}
      {rows.length === 0 ? <Empty title="No checked work yet">When your teacher checks your writing, it shows up here.</Empty> : (
        <div className="list">{rows.map((r) => (
          <Link key={r.doc_id} to={`/writing/${r.doc_id}`}>
            <span className="band sm">{Number(r.band).toFixed(1)}</span>
            <span className="grow"><b>{r.writing_docs?.title}</b><span className="muted small">{fmtDate(r.published_at)} · {(r.feedback || "").slice(0, 90)}</span></span>
            {Icon.eye}
          </Link>
        ))}</div>
      )}
    </div>
  );
}
