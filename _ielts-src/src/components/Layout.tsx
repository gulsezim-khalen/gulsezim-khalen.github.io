import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { supabase } from "../lib/supabase";
import { Avatar, Icon, sectionIcon } from "./ui";
import { SECTIONS } from "../lib/types";

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [toReview, setToReview] = useState(0);
  const loc = useLocation();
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
          <NavLink to="/calendar">{Icon.clock} {isAdmin ? "Calendar" : "My classes"}</NavLink>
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
      <main className="main"><Outlet /></main>
    </div>
  );
}
