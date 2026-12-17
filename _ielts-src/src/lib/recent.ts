// "Continue where you left off": the last lessons / notebooks / students this person opened (kept on this device).
export type RecentItem = { path: string; title: string; kind: "lesson" | "writing" | "student" | "material"; at: number };
const KEY = (uid: string) => `ielts-recent-${uid}`;

export function addRecent(uid: string | undefined, item: Omit<RecentItem, "at">) {
  if (!uid || !item.title) return;
  try {
    const list = getRecent(uid).filter((x) => x.path !== item.path);
    localStorage.setItem(KEY(uid), JSON.stringify([{ ...item, at: Date.now() }, ...list].slice(0, 8)));
  } catch { /* storage full or blocked — not important */ }
}
export function getRecent(uid: string | undefined): RecentItem[] {
  if (!uid) return [];
  try { return JSON.parse(localStorage.getItem(KEY(uid)) || "[]"); } catch { return []; }
}
export function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24); return d === 1 ? "yesterday" : `${d} days ago`;
}
