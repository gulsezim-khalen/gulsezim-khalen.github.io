import { useState, type ReactNode } from "react";
import { getTheme, setTheme, type Theme } from "../lib/theme";

const NEXT: Record<Theme, Theme> = { auto: "light", light: "dark", dark: "auto" };
const LABEL: Record<Theme, string> = { auto: "Theme: automatic", light: "Theme: light", dark: "Theme: dark" };
const ICON: Record<Theme, ReactNode> = {
  light: <svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></g></svg>,
  dark: <svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>,
  auto: <svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" /></g></svg>,
};

/** Sun / moon / half-circle: light, dark, or follow the device. */
export default function ThemeButton() {
  const [t, setT] = useState<Theme>(getTheme());
  return (
    <button className="icon-btn theme-btn" title={LABEL[t]} key={t}
      onClick={() => { const n = NEXT[t]; setTheme(n); setT(n); }}>{ICON[t]}</button>
  );
}
