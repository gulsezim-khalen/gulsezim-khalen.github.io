export type Theme = "auto" | "light" | "dark";
const KEY = "ielts-theme";
const mq = () => window.matchMedia("(prefers-color-scheme: dark)");
export function getTheme(): Theme { try { return (localStorage.getItem(KEY) as Theme) || "auto"; } catch { return "auto"; } }
export function applyTheme(t: Theme = getTheme()) {
  const dark = t === "dark" || (t === "auto" && mq().matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#120d16" : "#fcfafd");
}
export function setTheme(t: Theme) { try { localStorage.setItem(KEY, t); } catch { /* private mode */ } applyTheme(t); }
export function watchTheme() { mq().addEventListener?.("change", () => { if (getTheme() === "auto") applyTheme("auto"); }); applyTheme(); }
