import { useEffect, useState } from "react";
import { useAuth } from "../auth";
import { ACTIONS, DEFAULTS, comboOf, comboProblem, isMac, readShortcuts, saveShortcuts, showCombo, type MarkAction, type Shortcuts } from "../lib/shortcuts";
import { useToast } from "./ui";

/** Profile card: the teacher presses the keys she wants for each kind of mark. */
export default function ShortcutsCard() {
  const { session } = useAuth();
  const toast = useToast();
  const [map, setMap] = useState<Shortcuts>(() => readShortcuts(session?.user.user_metadata));
  const [rec, setRec] = useState<MarkAction | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function save(next: Shortcuts, done: string) {
    const old = map;
    setMap(next); setRec(null); setProblem(null);
    try { await saveShortcuts(next); toast(done); }
    catch (e: any) { setMap(old); toast(e.message ?? "Couldn't save. Try again"); }
  }
  useEffect(() => {
    if (!rec) return;
    const key = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (e.code === "Escape") { setRec(null); setProblem(null); return; }
      const name = ACTIONS.find((a) => a.id === rec)!.name;
      if (e.code === "Backspace" && !e.metaKey && !e.ctrlKey && !e.altKey) { save({ ...map, [rec]: "" }, `${name}: shortcut turned off`); return; }
      const c = comboOf(e);
      if (!c) return; // only ⌘ or ⇧ so far
      const p = comboProblem(c, map, rec);
      if (p) setProblem(p); else save({ ...map, [rec]: c }, `${name}: ${showCombo(c)}`);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [rec, map]);

  const changed = ACTIONS.some((a) => map[a.id] !== DEFAULTS[a.id]);
  return (
    <div className="card plain" id="shortcuts" style={{ marginBottom: 22 }}>
      <h3 style={{ marginBottom: 6 }}>Keyboard shortcuts</h3>
      <p className="muted small" style={{ marginBottom: 12 }}>For checking a writing notebook. Select text, or just put the cursor in a word, and press the keys. The same keys again take the mark off.</p>
      <div className="keys">
        {ACTIONS.map((a) => (
          <div key={a.id} className="keys-row">
            <div><b>{a.name}</b><div className="muted small">{a.hint}</div>
              {rec === a.id && problem && <div className="field-msg bad" role="alert">{problem}</div>}</div>
            <button type="button" className={`keys-btn ${rec === a.id ? "rec" : ""}`} aria-label={`${a.name}: ${showCombo(map[a.id]) || "off"}. Change`}
              onClick={() => { setProblem(null); setRec(rec === a.id ? null : a.id); }} onBlur={() => { if (rec === a.id) { setRec(null); setProblem(null); } }}>
              {rec === a.id ? "Press the keys…" : showCombo(map[a.id]) || <span className="muted">Off</span>}</button>
          </div>
        ))}
      </div>
      <p className="muted small" style={{ marginTop: 12 }}>Click a shortcut and press new keys{isMac ? ", for example ⌥S" : ", for example Alt+S"}. Esc cancels, {isMac ? "⌫" : "Backspace"} turns the shortcut off.</p>
      {changed && <button className="btn quiet sm" style={{ marginTop: 10 }} onClick={() => save({ ...DEFAULTS }, "Standard shortcuts are back")}>Back to the standard ones</button>}
    </div>
  );
}
