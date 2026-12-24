import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { PracticeResult, Profile } from "../lib/types";
import { testForWeek, engnovateUrl, type Skill } from "../lib/practice";
import { PracticeItem } from "../components/Practice";
import { Spinner } from "../components/ui";

/** One week's Cambridge practice inside the platform: how it works, a button to the test, and where the score goes. */
export default function PracticePage() {
  const { week = "1" } = useParams();
  const [sp] = useSearchParams();
  const { profile, isAdmin, ielts } = useAuth();
  const sid = isAdmin ? sp.get("student") : profile?.id;
  const w = Math.max(1, Number(week) || 1);
  const ct = testForWeek(w);
  const [res, setRes] = useState<PracticeResult[] | null>(null);
  const [student, setStudent] = useState<Profile | null>(null);
  const load = async () => {
    if (!sid) { setRes([]); return; }
    const { data } = await supabase.from("practice_results").select("*").eq("student_id", sid).eq("book", ct.book).eq("test", ct.test);
    setRes((data ?? []) as PracticeResult[]);
    if (isAdmin) { const { data: p } = await supabase.from("profiles").select("*").eq("id", sid).maybeSingle(); setStudent(p as Profile); }
  };
  useEffect(() => { load(); }, [sid, w]);
  if (!ielts) return <div className="empty"><h3>This page is part of the IELTS course</h3><p>Your teacher can open that course for you.</p><Link to="/">Back</Link></div>;
  if (!res) return <Spinner />;
  const r = (s: Skill) => res.find((x) => x.skill === s);
  return (
    <div style={{ maxWidth: 860 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Week {w} · Cambridge practice{student ? ` · ${student.full_name || student.username}` : ""}</div>
          <h1>Cambridge {ct.book} · <em>Test {ct.test}</em></h1>
          <p className="lede">Do the full Reading and Listening test of this week like in the exam, then enter how many answers you got right. Your IELTS band is worked out automatically and goes into your progress.</p>
        </div>
        <Link className="btn quiet sm" to={isAdmin && sid ? `/students/${sid}` : "/course"}>← {isAdmin ? "Student" : "My course"}</Link>
      </div>
      <div className="card plain stack">
        <ol className="steps-list">
          <li><b>Reading</b> — 60 minutes, 3 passages, 40 questions. No extra time to transfer answers.</li>
          <li><b>Listening</b> — about 30 minutes, 4 parts, 40 questions. Play the audio only once.</li>
          <li>Check your answers on Engnovate, count the correct ones and enter the number below.</li>
        </ol>
        {sid ? (["reading", "listening"] as const).map((sk) => (
          <PracticeItem key={sk} studentId={sid} week={w} skill={sk} book={ct.book} test={ct.test} result={r(sk)} readOnly={isAdmin} onSaved={load} />
        )) : (
          <div className="row" style={{ gap: 8 }}>
            <a className="btn sm" href={engnovateUrl("reading", ct.book, ct.test)} target="_blank" rel="noreferrer">Open the Reading test</a>
            <a className="btn sm" href={engnovateUrl("listening", ct.book, ct.test)} target="_blank" rel="noreferrer">Open the Listening test</a>
            <span className="muted small">Open this page from a student's schedule to see their scores.</span>
          </div>
        )}
      </div>
    </div>
  );
}
