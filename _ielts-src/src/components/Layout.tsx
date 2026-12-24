import Logo from "./Logo";
import ThemeButton from "./ThemeButton";
import { WinterRow } from "./Winter";
import CommandMenu, { cmdKey } from "./CommandMenu";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { supabase } from "../lib/supabase";
import { Avatar, Icon, Modal } from "./ui";
import { endPreview, resetPreview, startPreview } from "../lib/preview";
import { useLiveDocs } from "./LiveWriting";
import { useSpace } from "../lib/space";

export default function Layout() {
  const { profile, isAdmin, ielts, courses, signOut } = useAuth();
  const here = useSpace();
  const space = isAdmin ? here : ielts || !courses.length ? here : "ge"; // a General English student never leaves General English
  useEffect(() => { const r = document.documentElement; if (space === "ge") r.dataset.space = "ge"; else delete r.dataset.space; return () => { delete r.dataset.space; }; }, [space]);
  const [askOut, setAskOut] = useState(false);
  const [open, setOpen] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [acct, setAcct] = useState(false);
  const [toReview, setToReview] = useState(0);
  const [hwCount, setHwCount] = useState(0);
  const loc = useLocation();
  const [busy, setBusy] = useState(false);
  const live = useLiveDocs(undefined, isAdmin);
  const isPreview = !!profile?.preview_of;
  async function run(f: () => Promise<void>) {
    setBusy(true);
    try { await f(); } catch (e: any) { alert(e.message ?? String(e)); } finally { setBusy(false); }
  }
  useEffect(() => { setOpen(false); setAcct(false); }, [loc.pathname]);
  useEffect(() => {
    if (!isAdmin) return;
    supabase.from("writing_docs").select("id", { count: "exact", head: true }).eq("status", "submitted")
      .then(({ count }) => setToReview(count ?? 0));
  }, [isAdmin, loc.pathname]);
  useEffect(() => {
    if (!profile?.id) return;
    // teacher: handed in and not checked yet; student: still to do
    const q = supabase.from("assignment_targets").select("id", { count: "exact", head: true }).is(isAdmin ? "reviewed_at" : "submitted_at", null);
    (isAdmin ? q.not("submitted_at", "is", null) : q.eq("student_id", profile.id)).then(({ count }) => setHwCount(count ?? 0));
  }, [isAdmin, profile?.id, loc.pathname]);

  return (
    <div className="shell">
      <div className="topbar-mobile">
        <span className="mark"><Logo /></span>
        <span className="row" style={{ gap: 4 }}><button className="icon-btn" title="Search" onClick={() => setCmd(true)}>{Icon.search}</button>
        <button className="icon-btn" title="Menu" onClick={() => setOpen(!open)}>{Icon.menu}</button></span>
      </div>
      <aside className={`side ${open ? "open" : ""}`}>
        <NavLink to="/" className="mark" aria-label="Julie, home"><Logo /></NavLink>
        <div className="mark-sub">{isAdmin ? (space === "ge" ? "General English" : space === "ielts" ? "IELTS" : "English Studio") : ielts ? "IELTS Studio" : "General English"}</div>
        <button className="search-btn" onClick={() => setCmd(true)}>{Icon.search}<span>Search</span><kbd>{cmdKey}</kbd></button>
        <nav className="nav">
          <NavLink to="/" end>{Icon.home} {isAdmin ? "Dashboard" : "My week"}{isAdmin && live.length > 0 && <span className="count live-count" title="Students writing now"><span className="live-dot" /> {live.length}</span>}</NavLink>
          {!isAdmin && <NavLink to="/course">{Icon.book} My course</NavLink>}
          <NavLink to="/calendar">{Icon.clock} {isAdmin ? "Schedule" : "My schedule"}</NavLink>
          <NavLink to="/homework">{Icon.pen} Homework {hwCount > 0 && <span className="count" title={isAdmin ? "Handed in, waiting for you" : "To do"}>{hwCount}</span>}</NavLink>
          {isAdmin ? <>
            <NavLink to="/reviews">{Icon.inbox} To review {toReview > 0 && <span className="count">{toReview}</span>}</NavLink>
            {([["ielts", "IELTS", ""], ["ge", "General English", "/ge"]] as const).map(([id, label, b]) => {
              const on = (p: string) => space === id && (loc.pathname.startsWith(b + p) || (p === "/students" ? loc.pathname.startsWith("/students/") : p === "/lessons" && loc.pathname.startsWith("/lessons/"))) ? "active" : "";
              return (
                <div key={id} className={`nav-space ${id} ${space === id ? "here" : ""}`}>
                  <div className="nav-label">{label}</div>
                  <Link className={on("/students")} to={`${b}/students`}>{Icon.users} Students</Link>
                  <Link className={on("/lessons")} to={`${b}/lessons`}>{Icon.book} Lessons</Link>
                  <Link className={on("/program")} to={`${b}/program`}>{Icon.layers} Programme</Link>
                  <Link className={on("/library")} to={`${b}/library`}>{Icon.folder} Library</Link>
                  {id === "ielts" && <Link className={on("/mocks")} to="/mocks">{Icon.check} Mock tests</Link>}
                </div>
              );
            })}
          </> : <>
            <div className="nav-gap" />
            <NavLink to="/my-writing">{Icon.pen} My writing</NavLink>
            <NavLink to="/vocabulary">{Icon.read} My words</NavLink>
            {profile?.mock_enabled && <NavLink to="/mocks">{Icon.check} Mock tests</NavLink>}
            <NavLink to="/library">{Icon.folder} Materials</NavLink>
            <NavLink to="/results">{Icon.check} Feedback</NavLink>
          </>}
        </nav>
        <div className="side-foot">
          <button className="who-btn" aria-expanded={acct} onClick={() => setAcct(!acct)}>
            <Avatar p={profile} />
            <span className="who"><b>{profile?.full_name || profile?.username}</b><small>{isAdmin ? "Teacher" : "Student"}</small></span>
            <span className="who-chev">{Icon.up}</span>
          </button>
          {acct && <>
            <div className="acct-scrim" onClick={() => setAcct(false)} />
            <div className="acct-menu" role="menu">
              <NavLink to="/profile" role="menuitem" onClick={() => setAcct(false)}>{Icon.user} Profile</NavLink>
              {isAdmin && <NavLink to="/team" role="menuitem" onClick={() => setAcct(false)}>{Icon.key} Team</NavLink>}
              {isAdmin && (profile?.is_owner || profile?.can_preview) && <button role="menuitem" disabled={busy} onClick={() => { setAcct(false); run(() => startPreview()); }}>{Icon.eye} {busy ? "Opening…" : "View as student"}</button>}
              <div className="acct-row"><span>Theme</span><ThemeButton /></div>
              <WinterRow />
              <button role="menuitem" className="acct-out" onClick={() => { setAcct(false); setAskOut(true); }}>{Icon.out} Sign out</button>
            </div>
          </>}
        </div>
      </aside>
      <CommandMenu isAdmin={isAdmin} uid={profile?.id} open={cmd} setOpen={setCmd} />
      {askOut && <Modal title="Sign out?" onClose={() => setAskOut(false)}
        foot={<><button className="btn quiet sm" onClick={() => setAskOut(false)}>Stay</button>
          <button className="btn fill sm" onClick={async () => { setAskOut(false); await signOut(); }}>Sign out</button></>}>
        <p style={{ margin: 0 }}>Are you sure you want to sign out?</p>
      </Modal>}
      <main className="main">
        {isPreview && (
          <div className="preview-bar">
            <span><b>Student preview</b> — you see the platform exactly as a student, with every lesson and material open. Your answers here are test data.</span>
            <span className="row" style={{ gap: 8 }}>
              <button className="btn sm quiet" disabled={busy} onClick={() => { if (confirm("Start the preview again with no progress?")) run(resetPreview); }}>Reset progress</button>
              <button className="btn sm" disabled={busy} onClick={() => run(endPreview)}>Back to teacher view</button>
            </span>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
