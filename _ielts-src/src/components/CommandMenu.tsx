import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { fuzzyMatch } from "../lib/fuzzy";
import { getRecent } from "../lib/recent";
import { Icon } from "./ui";
import { courseTitle } from "../lib/courses";

type Item = { id: string; group: string; label: string; hint?: string; to: string };

export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const cmdKey = isMac ? "⌘K" : "Ctrl K";

/** ⌘K / Ctrl+K: jump to any page, lesson, student or material by typing a few letters. */
export default function CommandMenu({ isAdmin, uid, open, setOpen }: { isAdmin: boolean; uid?: string; open: boolean; setOpen: (v: boolean) => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [data, setData] = useState<Item[]>([]);
  const [loaded, setLoaded] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(!open); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    setQ(""); setSel(0); setLoaded(false);
    setTimeout(() => input.current?.focus(), 30);
    (async () => {
      const [l, m, s] = await Promise.all([
        supabase.from("lessons").select("id,title,section,course").order("position"),
        supabase.from("materials").select("id,name,kind,course").order("name"),
        isAdmin ? supabase.from("profiles").select("id,full_name,username,email,role").eq("role", "student") : Promise.resolve({ data: [] as any[] }),
      ]);
      setData([
        ...(l.data ?? []).map((x: any): Item => ({ id: `l${x.id}`, group: "Lessons", label: x.title, hint: isAdmin ? `${x.course === "ielts" ? "IELTS" : courseTitle(x.course)} · ${x.section}` : x.section, to: isAdmin ? `/lessons/${x.id}/edit` : `/lessons/${x.id}` })),
        ...(s.data ?? []).map((x: any): Item => ({ id: `s${x.id}`, group: "Students", label: x.full_name || x.username || x.email, hint: x.email || (x.username ? `@${x.username}` : ""), to: `/students/${x.id}` })),
        ...(m.data ?? []).map((x: any): Item => ({ id: `m${x.id}`, group: "Library", label: x.name, hint: x.kind, to: isAdmin && x.course !== "ielts" ? "/ge/library" : "/library" })),
      ]);
      setLoaded(true);
    })();
  }, [open, isAdmin]);

  const pages: Item[] = useMemo(() => (isAdmin ? [
    ["Dashboard", "/"], ["Schedule", "/calendar"], ["IELTS students", "/students"], ["IELTS lessons", "/lessons"], ["IELTS programme", "/program"], ["IELTS library", "/library"],
    ["General English students", "/ge/students"], ["General English lessons", "/ge/lessons"], ["General English programme", "/ge/program"], ["General English library", "/ge/library"], ["To review", "/reviews"], ["Mock tests", "/mocks"], ["Team", "/team"], ["Profile", "/profile"],
  ] : [
    ["My week", "/"], ["My course", "/course"], ["My schedule", "/calendar"], ["My writing", "/my-writing"], ["My words", "/vocabulary"],
    ["Materials", "/library"], ["Feedback", "/results"], ["Profile", "/profile"],
  ]).map(([label, to]) => ({ id: `p${to}`, group: "Pages", label, to })), [isAdmin]);

  const results = useMemo(() => {
    if (!q.trim()) {
      const recent = uid ? getRecent(uid).slice(0, 5).map((r): Item => ({ id: `r${r.path}`, group: "Recently opened", label: r.title, hint: r.kind, to: r.path })) : [];
      return [...recent, ...pages];
    }
    return [...pages, ...data].filter((x) => fuzzyMatch(q, `${x.label} ${x.hint ?? ""}`)).slice(0, 40);
  }, [q, data, pages, uid]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);

  if (!open) return null;
  const go = (it?: Item) => { if (!it) return; setOpen(false); nav(it.to); };
  let last = "";
  return createPortal(
    <div className="overlay cmdk-overlay" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="cmdk" role="dialog" aria-label="Search">
        <div className="cmdk-search">
          {Icon.search}
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search lessons, students, materials, pages" aria-label="Search"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((v) => Math.min(results.length - 1, v + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((v) => Math.max(0, v - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); go(results[sel]); }
              else if (e.key === "Escape") setOpen(false);
            }} />
          <kbd>esc</kbd>
        </div>
        <div className="cmdk-list" ref={listRef}>
          {results.length === 0 && !loaded && <div className="cmdk-empty">Searching…</div>}
          {results.length === 0 && loaded && <div className="cmdk-empty">Nothing matches “{q}”. Try fewer letters.</div>}
          {results.map((it, i) => {
            const head = it.group !== last ? <div className="cmdk-group" key={`g${it.group}`}>{it.group}</div> : null;
            last = it.group;
            return [head, (
              <button key={it.id + i} data-i={i} className={`cmdk-item ${i === sel ? "on" : ""}`} onMouseMove={() => setSel(i)} onClick={() => go(it)}>
                <span className="cmdk-label">{it.label}</span>{it.hint && <span className="cmdk-hint">{it.hint}</span>}
                {i === sel && <kbd>↵</kbd>}
              </button>
            )];
          })}
        </div>
        <div className="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>{cmdKey}</kbd> open or close</span></div>
      </div>
    </div>, document.body);
}
