import { useState } from "react";
import type { QuizQ, Task, TaskAnswer } from "../lib/types";
import { Icon } from "./ui";

const norm = (s: string) => s.trim().toLowerCase().replace(/[’']/g, "'").replace(/[.!?]+$/, "").replace(/\s+/g, " ");
/** An answer may list alternatives separated by "|", e.g. "has lived|has been living". */
export const isRight = (q: QuizQ, given: string) => q.answer.split("|").some((a) => norm(a) === norm(given ?? ""));

/** Teacher: build an auto-checked exercise (multiple choice or type-the-answer). */
export function QuizEditor({ quiz, onChange }: { quiz: QuizQ[]; onChange: (q: QuizQ[]) => void }) {
  const upd = (i: number, p: Partial<QuizQ>) => onChange(quiz.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="muted small">Each question is checked automatically. Leave “Options” empty for a type-the-answer gap; separate several correct answers with “|”.</p>
      {quiz.map((q, i) => (
        <div key={i} className="card plain tight" style={{ display: "grid", gap: 8 }}>
          <div className="row">
            <span className="muted small" style={{ width: 22 }}>{i + 1}.</span>
            <input className="input" style={{ flex: 1 }} placeholder="Question, e.g. She ___ (live) here since 2019." value={q.q} onChange={(e) => upd(i, { q: e.target.value })} />
            <button className="icon-btn danger" title="Remove" onClick={() => onChange(quiz.filter((_, j) => j !== i))}>{Icon.x}</button>
          </div>
          <div className="grid g2" style={{ gap: 8 }}>
            <input className="input" placeholder="Options, comma-separated (optional)" value={(q.options ?? []).join(", ")}
              onChange={(e) => upd(i, { options: e.target.value ? e.target.value.split(",").map((s) => s.trim()) : [] })} />
            <input className="input" placeholder="Correct answer" value={q.answer} onChange={(e) => upd(i, { answer: e.target.value })} />
          </div>
          <input className="input" placeholder="Explanation shown after answering (optional)" value={q.explain ?? ""} onChange={(e) => upd(i, { explain: e.target.value })} />
        </div>
      ))}
      <div><button className="btn quiet sm" onClick={() => onChange([...quiz, { q: "", options: [], answer: "" }])}>{Icon.plus} Add question</button></div>
    </div>
  );
}

/** Student: do the exercise, see the score and corrections. */
export function QuizRunner({ task, answer, readOnly, onSubmit, showKey }: {
  task: Task; answer?: TaskAnswer; readOnly: boolean; onSubmit: (vals: string[], score: number) => Promise<unknown>; showKey?: boolean;
}) {
  const quiz = task.quiz ?? [];
  const [vals, setVals] = useState<string[]>(() => quiz.map((_, i) => answer?.answers?.[i] ?? ""));
  const [checked, setChecked] = useState(!!answer?.submitted_at);
  const [busy, setBusy] = useState(false);
  const right = quiz.filter((q, i) => isRight(q, vals[i])).length;

  async function submit() {
    setBusy(true);
    await onSubmit(vals, Math.round((right / Math.max(1, quiz.length)) * 100));
    setChecked(true); setBusy(false);
  }
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      {quiz.map((q, i) => {
        const ok = isRight(q, vals[i]);
        return (
          <div key={i} className={`quiz-q ${checked ? (ok ? "ok" : "bad") : ""}`}>
            <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>{i + 1}. {q.q}</div>
            {q.options && q.options.length > 0 ? (
              <div className="row" style={{ gap: 6 }}>
                {q.options.map((o) => (
                  <button key={o} type="button" disabled={checked || readOnly}
                    className={`opt sm ${vals[i] === o ? "picked" : ""} ${checked && isRight(q, o) ? "right" : ""} ${checked && vals[i] === o && !ok ? "wrong" : ""}`}
                    onClick={() => setVals(vals.map((v, j) => (j === i ? o : v)))}>{o}</button>
                ))}
              </div>
            ) : (
              <input className="input" disabled={checked || readOnly} value={vals[i]} placeholder="Your answer…"
                onChange={(e) => setVals(vals.map((v, j) => (j === i ? e.target.value : v)))} />
            )}
            {checked && !ok && <div className="small" style={{ marginTop: 6 }}>Correct: <b>{q.answer.split("|").join(" / ")}</b></div>}
            {!checked && showKey && <div className="small muted" style={{ marginTop: 6 }}>Answer: <b>{q.answer.split("|").join(" / ")}</b></div>}
            {checked && q.explain && <div className="muted small" style={{ marginTop: 4 }}>{q.explain}</div>}
          </div>
        );
      })}
      {readOnly && answer?.submitted_at && <div className="row"><span className={`pill ${right / quiz.length >= 0.8 ? "ok" : "warn"}`}>{right} / {quiz.length} correct · {answer.score ?? Math.round((right / Math.max(1, quiz.length)) * 100)}%</span>
        <span className="muted small">Last attempt</span></div>}
      {!readOnly && (
        <div className="row">
          {!checked
            ? <button className="btn fill sm" disabled={busy || vals.every((v) => !v)} onClick={submit}>{busy ? "Checking…" : "Check my answers"}</button>
            : <><span className={`pill ${right / quiz.length >= 0.8 ? "ok" : "warn"}`}>{right} / {quiz.length} correct</span>
              <button className="btn quiet sm" onClick={() => { setChecked(false); setVals(quiz.map(() => "")); }}>Try again</button></>}
        </div>
      )}
    </div>
  );
}
