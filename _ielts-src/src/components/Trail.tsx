import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { inSeason, winterOn } from "../lib/winter";
import { setTrail, startTrail, trailOn } from "../lib/trail";
import { QUIET } from "./Winter";

const hasMouse = () => matchMedia("(hover:hover) and (pointer:fine)").matches;

/** Ice behind the cursor while it snows, sparkles the rest of the time. */
export default function Trail() {
  const { pathname } = useLocation();
  const [on, setOn] = useState(trailOn), [snow, setSnow] = useState(winterOn);
  useEffect(() => {
    const f = () => { setOn(trailOn()); setSnow(winterOn()); };
    addEventListener("trail", f); addEventListener("winter", f);
    return () => { removeEventListener("trail", f); removeEventListener("winter", f); };
  }, []);
  const run = on && hasMouse() && !QUIET.test(pathname) && !matchMedia("(prefers-reduced-motion:reduce)").matches;
  const kind = snow && inSeason() ? "ice" : "sparkle";
  useEffect(() => (run ? startTrail(kind) : undefined), [run, kind]);
  return null;
}

/** Row in the account menu: turn the trail on or off on this device. */
export function TrailRow() {
  const [on, setOn] = useState(trailOn);
  if (!hasMouse()) return null;
  return (
    <div className="acct-row"><span>Cursor trail</span>
      <button className="icon-btn theme-btn" aria-pressed={on} title={on ? "Cursor trail: on" : "Cursor trail: off"} style={{ opacity: on ? 1 : 0.45 }}
        onClick={() => { setTrail(!on); setOn(!on); }}>
        <svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M14 4c.6 4 2 5.4 6 6-4 .6-5.4 2-6 6-.6-4-2-5.4-6-6 4-.6 5.4-2 6-6ZM6 15c.3 2 1 2.700 3 3-2 .3-2.700 1-3 3-.3-2-1-2.700-3-3 2-.3 2.700-1 3-3Z" /></svg>
      </button></div>
  );
}
