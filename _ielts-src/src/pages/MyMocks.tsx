import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth";
import type { MockTest, Profile } from "../lib/types";
import { Avatar, Empty, Icon, Spinner, fmtDate } from "../components/ui";
import { NewMockModal, StudentPicker, openMockFor } from "../components/MockList";
import { Modal, useToast } from "../components/ui";

/** Students: their mock tests. Teachers: every mock test, newest first. */
export default function MyMocks() {
  const { isAdmin, profile } = useAuth();
  const [mocks, setMocks] = useState<MockTest[] | null>(null);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  const [creating, setCreating] = useState(false);
  const [sets, setSets] = useState<any[]>([]);
  const [access, setAccess] = useState<any | null>(null);   // the set we are adding students to
  const [pick, setPick] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = () => {
    supabase.from("mock_tests").select("*").order("created_at", { ascending: false }).then(({ data }) => setMocks((data ?? []) as MockTest[]));
    if (isAdmin) supabase.from("mock_sets").select("*").order("created_at", { ascending: false }).then(({ data }) => setSets(data ?? []));
    if (isAdmin) supabase.from("profiles").select("*").eq("role", "student").order("full_name").then(({ data }) => setPeople(Object.fromEntries((data ?? []).map((p: any) => [p.id, p]))));
  };
  useEffect(load, [isAdmin]);
  const realStudents = Object.values(people).filter((p) => !p.preview_of);
  async function addAccess() {
    if (!access || !pick.length) return;
    setBusy(true);
    try { for (const sid of pick) await openMockFor(access, sid); toast(`Opened to ${pick.length} ${pick.length === 1 ? "student" : "students"}`); }
    catch (e: any) { toast(e.message); }
    setBusy(false); setAccess(null); setPick([]); load();
  }
  if (!mocks) return <Spinner />;
  const graded = mocks.filter((m) => m.published && m.overall_band != null).reverse();
  return (
    <div style={{ maxWidth: 900 }}>
      <div className="page-head"><div><div className="eyebrow">Exam conditions</div><h1>{isAdmin ? <>All <em>mock tests</em></> : <>My <em>mock tests</em></>}</h1>
        <p className="lede">{isAdmin ? "A paid monthly extra. Create a test, then press “Add access” to open it to the students who paid." : "A full IELTS test once a month to measure your progress."}</p></div>
        {isAdmin && <button className="btn fill" onClick={() => setCreating(true)}>{Icon.plus} New mock test</button>}</div>
      {creating && <NewMockModal asSet students={realStudents} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load(); }} />}
      {access && (
        <Modal title={`Add access · ${access.title}`} onClose={() => { setAccess(null); setPick([]); }}
          foot={<><button className="btn quiet sm" onClick={() => { setAccess(null); setPick([]); }}>Cancel</button>
            <button className="btn fill sm" disabled={busy || !pick.length} onClick={addAccess}>{busy ? "Opening…" : `Open to ${pick.length || ""} ${pick.length === 1 ? "student" : "students"}`}</button></>}>
          <p className="muted small" style={{ marginBottom: 12 }}>Each chosen student gets this test (Listening & Reading on engnovate, Writing and Speaking on the platform). Mock tests are turned on for them.</p>
          <StudentPicker students={realStudents} value={pick} onChange={setPick} disabled={(mocks ?? []).filter((m: any) => m.set_id === access.id).map((m) => m.student_id)} />
        </Modal>
      )}
      {isAdmin && sets.length > 0 && (
        <div className="stack" style={{ gap: 14, marginBottom: 26 }}>
          {sets.map((st) => {
            const rows = (mocks ?? []).filter((m: any) => m.set_id === st.id);
            const toCheck = rows.filter((m) => m.status === "submitted").length;
            return (
              <div key={st.id} className="card plain mock-set">
                <div className="row between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <h3 style={{ margin: 0 }}>{st.title}</h3>
                    <span className="muted small">{st.scheduled_at ? fmtDate(st.scheduled_at) : "No date"} · Listening C{st.listening_book} T{st.listening_test} · Reading C{st.reading_book} T{st.reading_test}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    {toCheck > 0 && <span className="pill warn">{toCheck} to check</span>}
                    <button className="btn sm" onClick={() => { setAccess(st); setPick([]); }}>{Icon.plus} Add access</button>
                  </div>
                </div>
                {rows.length === 0 ? <p className="muted small" style={{ marginTop: 10 }}>No students yet — press “Add access”.</p> : (
                  <div className="pick-chips" style={{ marginTop: 12 }}>
                    {rows.map((m) => (
                      <Link key={m.id} to={`/mock/${m.id}`} className={`stu-chip ${m.status}`} title={m.status === "open" ? "In progress" : m.status === "submitted" ? "Submitted — to check" : "Checked"}>
                        <Avatar p={people[m.student_id] ?? null} />{people[m.student_id]?.full_name ?? "Student"}
                        {m.published && m.overall_band != null ? <b>{Number(m.overall_band).toFixed(1)}</b> : <i>{m.status === "open" ? "to do" : m.status === "submitted" ? "check" : "checked"}</i>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!isAdmin && graded.length > 1 && (
        <div className="card" style={{ marginBottom: 22 }}>
          <div className="small muted">Overall band over time</div>
          <div className="row" style={{ gap: 16, marginTop: 8 }}>{graded.map((m) => <div key={m.id} className="mock-score"><span>{fmtDate(m.scheduled_at, false)}</span><b>{Number(m.overall_band).toFixed(1)}</b></div>)}</div>
        </div>
      )}
      {isAdmin && sets.length > 0 && mocks.some((m: any) => !m.set_id) && <h3>Other mock tests</h3>}
      {(isAdmin ? sets.length === 0 && mocks.length === 0 : mocks.length === 0) ? <Empty title="No mock tests yet">{isAdmin ? "Press “New mock test” to create the first one." : profile?.mock_enabled ? "Your teacher will add your first mock test." : "Ask your teacher about monthly mock tests."}</Empty> : (
        (isAdmin && sets.length > 0 && !mocks.some((m: any) => !m.set_id)) ? null : <div className="list">{mocks.filter((m: any) => !isAdmin || !m.set_id).map((m) => (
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
