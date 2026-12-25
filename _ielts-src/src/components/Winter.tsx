import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { inSeason, setWinter, startWinter, winterOn } from "../lib/winter";

// no snow where a student writes, answers or sits a test, and where a teacher edits a lesson
export const QUIET = /^\/(writing|mock|practice)\/|\/edit$/;

/** Snow over the whole platform, in December and January only. */
export default function Winter() {
  const { pathname } = useLocation();
  const [on, setOn] = useState(winterOn);
  useEffect(() => { const f = () => setOn(winterOn()); addEventListener("winter", f); return () => removeEventListener("winter", f); }, []);
  const run = on && inSeason() && !QUIET.test(pathname) && !matchMedia("(prefers-reduced-motion:reduce)").matches;
  useEffect(() => (run ? startWinter() : undefined), [run]);
  return null;
}

/** Row in the account menu: turn the snow on or off on this device. */
export function WinterRow() {
  const [on, setOn] = useState(winterOn);
  if (!inSeason()) return null;
  return (
    <div className="acct-row"><span>Snow</span>
      <button className="icon-btn theme-btn" aria-pressed={on} title={on ? "Snow: on" : "Snow: off"} style={{ opacity: on ? 1 : 0.45 }}
        onClick={() => { setWinter(!on); setOn(!on); }}>
        <svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" /></svg>
      </button></div>
  );
}
