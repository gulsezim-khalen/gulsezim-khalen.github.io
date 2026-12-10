import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { MockTest, Profile } from "../lib/types";
import { Avatar, Empty, Spinner, fmtDate } from "../components/ui";

/** Students: their mock tests. Teachers: every mock test, newest first. */
export default function MyMocks() {
  const { isAdmin, profile } = useAuth();
  const [mocks, setMocks] = useState<MockTest[] | null>(null);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  useEffect(() => {
    supabase.from("mock_tests").select("*").order("created_at", { ascending: false }).then(({ data }) => setMocks((data ?? []) as MockTest[]));
    if (isAdmin) supabase.from("profiles").select("*").eq("role", "student").then(({ data }) => setPeople(Object.fromEntries((data ?? []).map((p: any) => [p.id, p]))));
  }, [isAdmin]);
  if (!mocks) return <Spinner />;
  const graded = mocks.filter((m) => m.published && m.overall_band != null).reverse();
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head"><div><div className="eyebrow">Mock tests</div><h1>{isAdmin ? <>All <em>mock tests</em></> : <>My <em>mock tests</em></>}</h1>
        <p className="lede">{isAdmin ? "Turn mock tests on and create them on each student's page (tab “Mock tests”)." : "A full IELTS test once a month to measure your progress."}</p></div></div>
      {!isAdmin && graded.length > 1 && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="small muted">Overall band over time</div>
          <div className="row" style={{ gap: 16, marginTop: 8 }}>{graded.map((m) => <div key={m.id} className="mock-score"><span>{fmtDate(m.scheduled_at, false)}</span><b>{Number(m.overall_band).toFixed(1)}</b></div>)}</div>
        </div>
      )}
      {mocks.length === 0 ? <Empty title="No mock tests yet">{isAdmin ? "" : profile?.mock_enabled ? "Your teacher will add your first mock test." : "Ask your teacher about monthly mock tests."}</Empty> : (
        <div className="list">{mocks.map((m) => (
          <Link key={m.id} to={`/mock/${m.id}`}>
            {isAdmin && <Avatar p={people[m.student_id] ?? null} />}
            <span className="grow"><b>{isAdmin ? `${people[m.student_id]?.full_name ?? ""} · ` : ""}{m.title}</b><span className="muted small">{fmtDate(m.scheduled_at)}</span></span>
            {m.published && m.overall_band != null && <span className="band sm">{Number(m.overall_band).toFixed(1)}</span>}
            <span className={`pill ${m.status === "graded" ? "ok" : m.status === "submitted" ? "warn" : "ghost"}`}>{m.status === "open" ? "To do" : m.status === "submitted" ? (isAdmin ? "To check" : "Submitted") : "Checked"}</span>
          </Link>
        ))}</div>
      )}
    </div>
  );
}
