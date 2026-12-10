import { useState } from "react";
import { supabase } from "../lib/supabase";
import type { PracticeResult } from "../lib/types";
import { engnovateUrl, rawToBand, type Skill } from "../lib/practice";
import { Icon, sectionIcon, useToast } from "./ui";

/** One weekly Cambridge practice test: open it on engnovate.com, then enter the score here. */
export function PracticeItem({ studentId, week, skill, book, test, result, readOnly, onSaved }: {
  studentId: string; week: number; skill: Skill; book: number; test: number; result?: PracticeResult; readOnly?: boolean; onSaved?: () => void;
}) {
  const toast = useToast();
  const [raw, setRaw] = useState<string>(result ? String(result.raw) : "");
  const [edit, setEdit] = useState(!result);
  const name = skill === "reading" ? "Reading" : "Listening";
  async function save() {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0 || n > 40) return toast("Enter the number of correct answers, 0–40");
    const { error } = await supabase.from("practice_results").upsert(
      { student_id: studentId, book, test, skill, raw: n, band: rawToBand(skill, n), week }, { onConflict: "student_id,book,test,skill" });
    if (error) return toast(error.message);
    setEdit(false); toast(`Saved: ${n}/40 → band ${rawToBand(skill, n).toFixed(1)}`); onSaved?.();
  }
  return (
    <div className="course-item">
      <span className={`ci-icon ${name}`}>{sectionIcon[name]}</span>
      <div className="grow">
        <b>Cambridge {book} · Test {test} · {name}</b>
        <span className="muted small">Do the full test on engnovate.com (40 questions), then enter how many you got right.</span>
      </div>
      {result && !edit ? (
        <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <span className="pill ok">{result.raw}/40</span><span className="band sm">{Number(result.band).toFixed(1)}</span>
          {!readOnly && <button className="icon-btn" title="Change score" onClick={() => setEdit(true)}>{Icon.edit}</button>}
        </span>
      ) : readOnly ? <span className="pill ghost">Not done</span> : (
        <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
          <a className="btn sm" href={engnovateUrl(skill, book, test)} target="_blank" rel="noreferrer">{Icon.ext} Open test</a>
          <input className="input" style={{ width: 70, padding: "7px 8px" }} type="number" min={0} max={40} placeholder="/40" value={raw} onChange={(e) => setRaw(e.target.value)} />
          <button className="btn fill sm" disabled={raw === ""} onClick={save}>Save</button>
        </span>
      )}
    </div>
  );
}
