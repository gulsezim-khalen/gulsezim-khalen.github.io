import { createPortal } from "react-dom";
import { createContext, useEffect, useRef, useCallback, useContext, useState, type ReactNode } from "react";
import type { Profile, MaterialKind } from "../lib/types";

const P = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />;
const svg = (...d: string[]) => <svg viewBox="0 0 24 24">{d.map((x, i) => <g key={i}>{P(x)}</g>)}</svg>;
export const Icon = {
  home: svg("M3 11.5 12 4l9 7.5", "M5 10v10h14V10"),
  book: svg("M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z", "M4 19a2 2 0 0 1 2-2h13"),
  pen: svg("M4 20h4L19 9l-4-4L4 16v4Z", "m13 7 4 4"),
  mic: svg("M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z", "M5 11a7 7 0 0 0 14 0", "M12 18v3"),
  ear: svg("M7 9a5 5 0 1 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0", "M10 9a2 2 0 1 1 4 0"),
  read: svg("M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1V5Z", "M12 6v14"),
  folder: svg("M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6Z"),
  users: svg("M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M2 21a7 7 0 0 1 14 0", "M16 3.5a4 4 0 0 1 0 7.5", "M18 14a6 6 0 0 1 4 7"),
  check: svg("M4 12.5 9 17.5 20 6.5"),
  inbox: svg("M3 13h5l2 3h4l2-3h5", "M5 5h14l2 8v6H3v-6l2-8Z"),
  user: svg("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M4 21a8 8 0 0 1 16 0"),
  out: svg("M15 4h4v16h-4", "M10 8l-4 4 4 4", "M6 12h11"),
  plus: svg("M12 5v14", "M5 12h14"),
  layers: svg("M12 3l9 5-9 5-9-5z", "M3 13l9 5 9-5"),
  search: svg("M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14", "M20 20l-4-4"),
  trash: svg("M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13"),
  edit: svg("M4 20h4L19 9l-4-4L4 16v4Z"),
  eye: svg("M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"),
  link: svg("M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1", "M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"),
  up: svg("M12 19V5", "M6 11l6-6 6 6"),
  down: svg("M12 5v14", "M6 13l6 6 6-6"),
  clock: svg("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 7v5l3 2"),
  menu: svg("M4 7h16", "M4 12h16", "M4 17h16"),
  copy: svg("M8 8h11v11H8z", "M5 16V5h11"),
  x: svg("M6 6l12 12", "M18 6 6 18"),
  key: svg("M15 7a4 4 0 1 1-3.5 6L4 20.5V17h3v-3h3", "M16 8h.01"),
  upload: svg("M12 16V4", "M7 9l5-5 5 5", "M4 16v4h16v-4"),
  ext: svg("M14 4h6v6", "M20 4l-9 9", "M18 14v6H4V6h6"),
};
export const sectionIcon = {
  Vocabulary: svg("M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z", "M9 9h6", "M9 13h4"),
  Grammar: svg("M4 19 9 5l5 14", "M6 14h6", "M16 9h4M18 7v4"),
  Writing: Icon.pen, Speaking: Icon.mic, Listening: Icon.ear, Reading: Icon.read,
  Practice: Icon.check,
};

/** Loading placeholder: grey outlines of the page that shimmer, instead of a spinning circle. */
export function Spinner() {
  return (
    <div className="skel" aria-busy="true" aria-label="Loading">
      <i className="sk sk-title" /><i className="sk sk-line w60" />
      <div className="sk-list">{[0, 1, 2, 3, 4].map((k) => <div key={k} className="sk-row"><i className="sk sk-dot" /><i className="sk sk-line" style={{ width: `${72 - k * 7}%` }} /></div>)}</div>
    </div>
  );
}

export function Avatar({ p, lg }: { p: Pick<Profile, "full_name" | "avatar_url" | "username"> | null; lg?: boolean }) {
  const name = p?.full_name || p?.username || "?";
  const initials = name.split(/\s+/).map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  return <div className={`avatar ${lg ? "lg" : ""}`}>{p?.avatar_url ? <img src={p.avatar_url} alt="" /> : initials}</div>;
}

export function SectionPill({ s }: { s: string }) { return <span className={`pill ${s}`}>{s}</span>; }

export function FileIcon({ kind }: { kind: MaterialKind }) {
  const t: Record<MaterialKind, string> = { pdf: "PDF", image: "IMG", url: "URL", pptx: "PPT", xlsx: "XLS", docx: "DOC", other: "FILE", page: "WEB" };
  return <div className={`ficon ${kind}`}>{t[kind]}</div>;
}

export function fmtDate(d: string | null, withTime = true) {
  if (!d) return "No date";
  return new Date(d).toLocaleString("en-GB", withTime
    ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" });
}

export function Deadline({ date, done }: { date: string | null; done?: boolean }) {
  if (!date) return null;
  const ms = new Date(date).getTime() - Date.now();
  if (done) return <span className="pill ok">Done</span>;
  if (ms < 0) return <span className="pill bad">Class started</span>;
  const h = Math.floor(ms / 3.6e6);
  const label = h >= 48 ? `${Math.floor(h / 24)} days left` : h >= 1 ? `${h} h left` : `${Math.max(1, Math.floor(ms / 6e4))} min left`;
  return <span className={`pill ${h < 24 ? "warn" : "ghost"}`}>{label}</span>;
}

export function Modal({ title, onClose, children, foot, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} ref={growFromClick}>
        <div className="modal-head" onPointerDown={sheetDrag(onClose)}><h3>{title}</h3><button className="icon-btn" title="Close" onClick={onClose}>{Icon.x}</button></div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>, document.body
  );
}

/** On phones a pop-up is a bottom sheet: drag its top bar down to close it. */
function sheetDrag(onClose: () => void) {
  return (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth > 640 || e.pointerType === "mouse" || (e.target as HTMLElement).closest("button")) return;
    const modal = (e.currentTarget as HTMLElement).closest(".modal") as HTMLElement | null;
    if (!modal) return;
    const y0 = e.clientY, t0 = performance.now();
    let dy = 0;
    modal.style.transition = "none"; modal.style.animation = "none";
    const move = (ev: PointerEvent) => { dy = Math.max(0, ev.clientY - y0); modal.style.transform = `translateY(${dy}px)`; };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const fast = dy / Math.max(1, performance.now() - t0) > 0.6;
      modal.style.transition = "transform .25s cubic-bezier(.22,1,.36,1)";
      if (dy > 120 || (fast && dy > 30)) { modal.style.transform = "translateY(100%)"; setTimeout(onClose, 200); }
      else modal.style.transform = "";
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
}

/** The window grows out of the button that was pressed, not out of nowhere. */
let lastPress = { x: 0, y: 0, t: 0 };
if (typeof window !== "undefined") window.addEventListener("pointerdown", (e) => { lastPress = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
function growFromClick(el: HTMLDivElement | null) {
  if (!el || el.dataset.grown) return;
  el.dataset.grown = "1";
  if (Date.now() - lastPress.t > 1500) return;
  const r = el.getBoundingClientRect();
  el.style.transformOrigin = `${lastPress.x - r.left}px ${lastPress.y - r.top}px`;
  el.classList.add("from-click");
}

const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
/** Several messages in a row stack up neatly instead of replacing each other. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<{ id: number; m: string }[]>([]);
  const show = useCallback((m: string) => {
    const id = Date.now() + Math.random();
    setMsgs((x) => [...x.slice(-3), { id, m }]);
  }, []);
  const drop = useCallback((id: number) => setMsgs((x) => x.filter((t) => t.id !== id)), []);
  return <ToastCtx.Provider value={show}>{children}
    {msgs.length > 0 && <div className="toasts">{msgs.map((t, i) => <ToastItem key={t.id} m={t.m} i={msgs.length - 1 - i} onDone={() => drop(t.id)} />)}</div>}
  </ToastCtx.Provider>;
}

/** A toast waits while you hover it or the tab is in the background, so it is never missed. */
function ToastItem({ m, i, onDone }: { m: string; i: number; onDone: () => void }) {
  const left = useRef(2800), since = useRef(0), timer = useRef<number | undefined>(undefined), hover = useRef(false);
  useEffect(() => {
    const run = () => { if (hover.current || document.hidden) return; since.current = Date.now(); timer.current = window.setTimeout(onDone, left.current); };
    const pause = () => { if (timer.current === undefined) return; clearTimeout(timer.current); timer.current = undefined; left.current = Math.max(600, left.current - (Date.now() - since.current)); };
    const vis = () => (document.hidden ? pause() : run());
    run(); document.addEventListener("visibilitychange", vis);
    const el = ref.current;
    const enter = () => { hover.current = true; pause(); }, leave = () => { hover.current = false; run(); };
    el?.addEventListener("pointerenter", enter); el?.addEventListener("pointerleave", leave);
    return () => { pause(); document.removeEventListener("visibilitychange", vis); el?.removeEventListener("pointerenter", enter); el?.removeEventListener("pointerleave", leave); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ref = useRef<HTMLDivElement>(null);
  return <div ref={ref} className="toast" style={{ ["--i" as string]: i }}>{m}</div>;
}

/** Delete by holding the button: let go early and it drains back. No "are you sure?" window, no accidents. */
export function HoldButton({ onConfirm, children, ms = 1100, className = "", title, undoMs = 5000 }: { onConfirm: () => void; children: ReactNode; ms?: number; className?: string; title?: string; undoMs?: number }) {
  // Hold to confirm, then a few seconds to change your mind: the delete only runs if Undo isn't pressed.
  const [p, setP] = useState(0);
  const [left, setLeft] = useState(0);
  const timer = useRef<{ start: number; raf: number } | null>(null);
  const pending = useRef<{ t: number; iv: number; row: HTMLElement | null } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef(onConfirm); confirmRef.current = onConfirm;
  const stop = () => { if (timer.current) cancelAnimationFrame(timer.current.raf); timer.current = null; if (!pending.current) setP(0); };
  const commit = () => {
    const pd = pending.current; if (!pd) return;
    clearTimeout(pd.t); clearInterval(pd.iv); pd.row?.classList.remove("pending-delete"); pending.current = null;
    setLeft(0); setP(0);
    confirmRef.current();
  };
  const undo = () => {
    const pd = pending.current; if (!pd) return;
    clearTimeout(pd.t); clearInterval(pd.iv); pd.row?.classList.remove("pending-delete"); pending.current = null;
    setLeft(0); setP(0);
  };
  const start = () => {
    const t0 = performance.now();
    const tick = (t: number) => {
      const v = Math.min(1, (t - t0) / ms); setP(v);
      if (v >= 1) {
        timer.current = null;
        const row = btn.current?.closest<HTMLElement>("tr, .list > *, .lesson-card, .week-acc, .prog-week, .vocab-row, .modal") ?? null;
        row?.classList.add("pending-delete");
        const end = Date.now() + undoMs; setLeft(Math.ceil(undoMs / 1000));
        pending.current = { row, t: window.setTimeout(commit, undoMs), iv: window.setInterval(() => setLeft(Math.max(1, Math.ceil((end - Date.now()) / 1000))), 250) };
        return;
      }
      timer.current = { start: t0, raf: requestAnimationFrame(tick) };
    };
    timer.current = { start: t0, raf: requestAnimationFrame(tick) };
  };
  // leaving the page or closing the window while Undo is showing still deletes
  useEffect(() => () => { if (timer.current) cancelAnimationFrame(timer.current.raf); commit(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (left > 0) return (
    <button type="button" ref={btn} className={`hold-btn undo-btn ${className}`} onClick={undo} title="Undo the delete" style={{ ["--u" as string]: `${undoMs}ms` }}>
      <span className="undo-ring" aria-hidden="true" />↶ Undo · {left}
    </button>
  );
  return (
    <button type="button" ref={btn} className={`hold-btn ${className}`} title={title ?? "Hold to confirm"} aria-label={title ?? "Hold to confirm"}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !timer.current) { e.preventDefault(); start(); } }} onKeyUp={stop}
      onClick={(e) => e.preventDefault()} style={{ ["--p" as string]: p }}>
      <span className="hold-fill" />{children}{p > 0 && p < 1 && <span className="hold-tip">Keep holding…</span>}
    </button>
  );
}

/** Digits roll into place instead of just swapping. */
export function Odometer({ value, digits = 1 }: { value: number; digits?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r); }, []);
  const text = Number(value).toFixed(digits);
  return (
    <span className="odo" aria-label={text}>
      {text.split("").map((ch, i) => /\d/.test(ch)
        ? <span key={i} className="odo-col"><span className="odo-strip" style={{ transform: `translateY(-${on ? Number(ch) * 10 : 0}%)` }}>{"0123456789".split("").map((d) => <span key={d}>{d}</span>)}</span></span>
        : <span key={i}>{ch}</span>)}
    </span>
  );
}

/** A tick that draws itself when something is done. */
export function DoneCheck() {
  return <svg className="done-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7 12.5l3.2 3.2L17 9" /></svg>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children}</div>;
}

export function wordCount(text: string) { return (text.trim().match(/\S+/g) ?? []).length; }

/** First load of the app: the four skills roll past in a little window. */
export function LoadWords() {
  return (
    <div className="load-words" aria-busy="true" aria-label="Loading">
      <div className="eyebrow">IELTS Studio</div>
      <div className="lw-box"><span>Listen</span><span>Read</span><span>Write</span><span>Speak</span><span>Listen</span></div>
    </div>
  );
}
