import { supabase } from "./supabase";

/** Keyboard shortcuts for checking a writing notebook. Each teacher sets her own; they are kept in her account, so they work on every computer. */
export type MarkAction = "strike" | "cross" | "yellow" | "red" | "green" | "clear";
export type Shortcuts = Record<MarkAction, string>; // "Shift+Meta+KeyX"; "" = off

export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const ACTIONS: { id: MarkAction; name: string; hint: string }[] = [
  { id: "strike", name: "Strikethrough", hint: "One line through the text" },
  { id: "cross", name: "Cross out in red", hint: "A line and red: this shouldn't be here" },
  { id: "yellow", name: "Yellow", hint: "Word choice, style" },
  { id: "red", name: "Red", hint: "Grammar, spelling" },
  { id: "green", name: "Green", hint: "Well done" },
  { id: "clear", name: "Remove marks", hint: "Takes off the line and the colour" },
];
export const DEFAULTS: Shortcuts = {
  strike: isMac ? "Shift+Meta+KeyX" : "Ctrl+Shift+KeyX", cross: "Alt+KeyX",
  yellow: "Alt+Digit1", red: "Alt+Digit2", green: "Alt+Digit3", clear: "Alt+Digit0",
};

/** The saved set over the defaults; anything unknown is ignored. */
export function readShortcuts(meta: unknown): Shortcuts {
  const s = (meta as { shortcuts?: Record<string, unknown> } | null | undefined)?.shortcuts;
  const out = { ...DEFAULTS };
  if (s && typeof s === "object") for (const { id } of ACTIONS) if (typeof s[id] === "string") out[id] = s[id] as string;
  return out;
}
export async function saveShortcuts(s: Shortcuts) {
  const { error } = await supabase.auth.updateUser({ data: { shortcuts: s } });
  if (error) throw error;
}

const MOD = /^(Control|Alt|Shift|Meta|CapsLock|Fn|AltGraph)/;
/** The combination of a key press, by the key's place on the keyboard: the same in English, Russian and Italian layouts. */
export function comboOf(e: KeyboardEvent): string | null {
  if (!e.code || MOD.test(e.code)) return null;
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Meta", e.code].filter(Boolean).join("+");
}

const SIGNS: Record<string, string> = { Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Minus: "-", Equal: "=", Backquote: "`", IntlBackslash: "<", Space: "Space", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
const MAC: Record<string, string> = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Meta: "⌘" };
/** "⇧⌘X" on a Mac, "Ctrl+Shift+X" elsewhere. */
export function showCombo(c: string): string {
  if (!c) return "";
  const p = c.split("+"), code = p.pop()!, key = SIGNS[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
  return isMac ? p.map((m) => MAC[m]).join("") + key : [...p.map((m) => (m === "Meta" ? "Win" : m)), key].join("+");
}

const BASE = isMac ? "Meta" : "Ctrl";
const TAKEN = new Set([
  ..."ACVXZYBIUSKTWNQRLPFHM".split("").map((k) => `${BASE}+Key${k}`), ..."TNWZVQR".split("").map((k) => (isMac ? `Shift+Meta+Key${k}` : `Ctrl+Shift+Key${k}`)),
  ...(isMac ? [3, 4, 5, 6].map((n) => `Shift+Meta+Digit${n}`) : ["Alt+F4"]), ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${BASE}+Digit${n}`),
]);
/** Why a combination can't be used, or null when it is fine. */
export function comboProblem(c: string, all: Shortcuts, self: MarkAction): string | null {
  const p = c.split("+"), code = p.pop()!;
  if (!p.some((m) => m !== "Shift") && !/^F\d+$/.test(code)) return isMac ? "Add ⌘, ⌥ or ⌃, or the key would type a letter" : "Add Ctrl or Alt, or the key would type a letter";
  if (/^(Enter|Backspace|Delete|Tab|Escape|Arrow|Home|End)/.test(code)) return "This key is needed for typing. Try a letter or a number";
  if (TAKEN.has(c)) return `${showCombo(c)} is used by the browser or the editor. Try another one`;
  if (isMac && p.join() === "Alt" && /^(KeyE|KeyN|KeyU|KeyI|Backquote)$/.test(code)) return `${showCombo(c)} types accents on a Mac. Try another one`;
  const same = ACTIONS.find((a) => a.id !== self && all[a.id] === c);
  return same ? `${showCombo(c)} is already “${same.name}”` : null;
}
