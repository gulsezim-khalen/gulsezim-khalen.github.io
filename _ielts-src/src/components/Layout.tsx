import ThemeButton from "./ThemeButton";
import CommandMenu, { cmdKey } from "./CommandMenu";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { supabase } from "../lib/supabase";
import { Avatar, Icon, Modal } from "./ui";
import { endPreview, resetPreview, startPreview } from "../lib/preview";
import { useLiveDocs } from "./LiveWriting";

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const [askOut, setAskOut] = useState(false);
  const [open, setOpen] = useState(false);
  const [cmd, setCmd] = useState(false);
  const [toReview, setToReview] = useState(0);
  const loc = useLocation();
  const [busy, setBusy] = useState(false);
  const live = useLiveDocs(undefined, isAdmin);
  const isPreview = !!profile?.preview_of;
  async function run(f: () => Promise<void>) {
    setBusy(true);
    try { await f(); } catch (e: any) { alert(e.message ?? String(e)); } finally { setBusy(false); }
  }
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!isAdmin) return;
    supabase.from("writing_docs").select("id", { count: "exact", head: true }).eq("status", "submitted")
      .then(({ count }) => setToReview(count ?? 0));
  }, [isAdmin, loc.pathname]);

  return (
    <div className="shell">
      <div className="topbar-mobile">
        <span className="mark">Julie</span>
        <span className="row" style={{ gap: 4 }}><button className="icon-btn" title="Search" onClick={() => setCmd(true)}>{Icon.search}</button>
        <button className="icon-btn" title="Menu" onClick={() => setOpen(!open)}>{Icon.menu}</button></span>
      </div>
      <aside className={`side ${open ? "open" : ""}`}>
        <NavLink to="/" className="mark">Julie</NavLink>
        <div className="mark-sub">IELTS Studio</div>
        <button className="search-btn" onClick={() => setCmd(true)}>{Icon.search}<span>Search</span><kbd>{cmdKey}</kbd></button>
        <nav className="nav">
          <NavLink to="/" end>{Icon.home} {isAdmin ? "Dashboard" : "My week"}{isAdmin && live.length > 0 && <span className="count live-count" title="Students writing now"><span className="live-dot" /> {live.length}</span>}</NavLink>
          {!isAdmin && <NavLink to="/course">{Icon.book} My course</NavLink>}
          <NavLink to="/calendar">{Icon.clock} {isAdmin ? "Schedule" : "My schedule"}</NavLink>
          <div className="nav-label">{isAdmin ? "Content" : "My work"}</div>
          {isAdmin ? <>
            <NavLink to="/program">{Icon.clock} Programme</NavLink>
            <NavLink to="/lessons">{Icon.book} Lessons</NavLink>
            <NavLink to="/library">{Icon.folder} Library</NavLink>
            <div className="nav-label">Teaching</div>
            <NavLink to="/students">{Icon.users} Students</NavLink>
            <NavLink to="/reviews">{Icon.inbox} To review {toReview > 0 && <span className="count">{toReview}</span>}</NavLink>
            <NavLink to="/mocks">{Icon.check} Mock tests</NavLink>
            <div className="nav-label">Settings</div>
            <NavLink to="/team">{Icon.key} Team</NavLink>
            {(profile?.is_owner || profile?.can_preview) && <button className="nav-btn" disabled={busy} onClick={() => run(() => startPreview())}>{Icon.user} {busy ? "Opening…" : "View as student"}</button>}
          </> : <>
            <NavLink to="/my-writing">{Icon.pen} My writing</NavLink>
            <NavLink to="/vocabulary">{Icon.read} My words</NavLink>
            {profile?.mock_enabled && <NavLink to="/mocks">{Icon.check} Mock tests</NavLink>}
            <NavLink to="/library">{Icon.folder} Materials</NavLink>
            <NavLink to="/results">{Icon.check} Feedback</NavLink>
          </>}
          <NavLink to="/profile">{Icon.user} Profile</NavLink>
        </nav>
        <div className="side-foot">
          <Avatar p={profile} />
          <div className="who"><b>{profile?.full_name || profile?.username}</b><small>{isAdmin ? "Teacher" : "Student"}</small></div>
          <ThemeButton />
          <button className="icon-btn" title="Sign out" onClick={() => setAskOut(true)}>{Icon.out}</button>
        </div>
      </aside>
      <CommandMenu isAdmin={isAdmin} uid={profile?.id} open={cmd} setOpen={setCmd} />
      {askOut && <Modal title="Sign out?" onClose={() => setAskOut(false)}
        foot={<><button className="btn quiet sm" onClick={() => setAskOut(false)}>Stay</button>
          <button className="btn fill sm" onClick={async () => { setAskOut(false); await signOut(); }}>Sign out</button></>}>
        <p style={{ margin: 0 }}>Are you sure you want to sign out of IELTS Studio?</p>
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
