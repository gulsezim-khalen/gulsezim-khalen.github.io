import { useEffect, useState } from "react";
import type { ClassSession, Lesson } from "../lib/types";
import { calendarLink, classState } from "../lib/google";
import { Icon, fmtDate } from "./ui";

export const calIcon = (
  <svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.5" y="5" width="17" height="15" rx="1.5" /><path d="M3.5 10h17M8 3v4M16 3v4M12 13v4M10 15h4" /></g></svg>
);
export const camIcon = (
  <svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" /></g></svg>
);

/** Class time + "Join class" (Google Meet) + "Add to Google Calendar" for one session. */
export default function ClassBar({ session, lesson, who, compact }: { session: ClassSession; lesson?: Lesson | null; who?: string; compact?: boolean | "labeled" }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  const state = classState(session);
  const cal = calendarLink(session, lesson, who);
  const join = session.meet_url && state !== "over"
    ? <a className={`btn sm ${state === "soon" ? "fill" : ""}`} href={session.meet_url} target="_blank" rel="noreferrer">{camIcon} {state === "soon" ? "Join class now" : "Join class"}</a>
    : null;
  const add = state !== "over"
    ? compact === "labeled"
      ? <a className="btn sm quiet" href={cal} target="_blank" rel="noreferrer" title="Add to Google Calendar">{calIcon} Add to calendar</a>
      : <a className={compact ? "icon-btn" : "btn sm quiet"} href={cal} target="_blank" rel="noreferrer" title="Add to Google Calendar">{calIcon}{!compact && " Add to Google Calendar"}</a>
    : null;
  if (compact) return <span className="row" style={{ gap: 6 }}>{join}{add}</span>;
  return (
    <div className="row" style={{ marginTop: 16 }}>
      <span className={`pill ${state === "soon" ? "warn" : "ghost"}`}>{Icon.clock} {state === "soon" ? "Class is starting" : `Class: ${fmtDate(session.starts_at)}`} · {session.duration_min} min</span>
      {join}{add}
    </div>
  );
}
