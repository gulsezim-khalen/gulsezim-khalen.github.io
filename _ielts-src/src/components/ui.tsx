import { createPortal } from "react-dom";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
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

export function Spinner() { return <div className="center"><div className="spin" /></div>; }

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
      <div className={`modal ${wide ? "wide" : ""}`}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}>{Icon.x}</button></div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>, document.body
  );
}

const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const show = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2600); }, []);
  return <ToastCtx.Provider value={show}>{children}{msg && <div className="toast">{msg}</div>}</ToastCtx.Provider>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children}</div>;
}

export function wordCount(text: string) { return (text.trim().match(/\S+/g) ?? []).length; }
