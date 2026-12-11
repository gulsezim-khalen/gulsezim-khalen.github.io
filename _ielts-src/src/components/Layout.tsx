import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { supabase } from "../lib/supabase";
import { Avatar, Icon, sectionIcon } from "./ui";
import { SECTIONS } from "../lib/types";
import { endPreview, resetPreview, startPreview } from "../lib/preview";

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [toReview, setToReview] = useState(0);
  const loc = useLocation();
  const [busy, setBusy] = useState(false);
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
        <button className="icon-btn" onClick={() => setOpen(!open)}>{Icon.menu}</button>
      </div>
      <aside className={`side ${open ? "open" : ""}`}>
        <NavLink to="/" className="mark">Julie</NavLink>
        <div className="mark-sub">IELTS Studio</div>
        <nav className="nav">
          <NavLink to="/" end>{Icon.home} {isAdmin ? "Dashboard" : "My week"}</NavLink>
          {!isAdmin && <NavLink to="/course">{Icon.book} My course</NavLink>}
          <NavLink to="/calendar">{Icon.clock} {isAdmin ? "Calendar" : "My schedule"}</NavLink>
          {isAdmin && <>
            <div className="nav-label">Sections</div>
            {SECTIONS.map((s) => <NavLink key={s} to={`/section/${s}`}>{sectionIcon[s]} {s}</NavLink>)}
          </>}
          <div className="nav-label">{isAdmin ? "Studio" : "My work"}</div>
          {isAdmin ? <>
            <NavLink to="/program">{Icon.clock} Programme</NavLink>
            <NavLink to="/lessons">{Icon.book} All lessons</NavLink>
            <NavLink to="/library">{Icon.folder} Library</NavLink>
            <NavLink to="/students">{Icon.users} Students</NavLink>
            <NavLink to="/reviews">{Icon.inbox} To review {toReview > 0 && <span className="count">{toReview}</span>}</NavLink>
            <NavLink to="/mocks">{Icon.check} Mock tests</NavLink>
            <NavLink to="/team">{Icon.key} Team</NavLink>
            <button className="nav-btn" disabled={busy} onClick={() => run(() => startPreview())}>{Icon.user} {busy ? "Opening…" : "View as student"}</button>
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
          <button className="icon-btn" title="Sign out" onClick={signOut}>{Icon.out}</button>
        </div>
      </aside>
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
