import type { ClassSession, Lesson } from "./types";

const gcalDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Link that opens Google Calendar with the class pre-filled. */
export function calendarLink(s: ClassSession, lesson?: Lesson | null, who?: string) {
  const start = new Date(s.starts_at);
  const end = new Date(start.getTime() + (s.duration_min || 60) * 60000);
  const base = `${location.origin}${location.pathname}`;
  const details = [
    lesson?.summary,
    s.meet_url ? `Google Meet: ${s.meet_url}` : "",
    lesson ? `Homework before class: ${base}#/lessons/${lesson.id}` : `IELTS Studio: ${base}`,
    s.note,
  ].filter(Boolean).join("\n\n");
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `IELTS${lesson ? ` ${lesson.section}: ${lesson.title}` : " class"}${who ? ` · ${who}` : ""}`,
    dates: `${gcalDate(start)}/${gcalDate(end)}`,
    details,
    location: s.meet_url || "",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** "soon" = from 15 min before start until the end of class. */
export function classState(s: ClassSession | null): "none" | "later" | "soon" | "over" {
  if (!s) return "none";
  const start = new Date(s.starts_at).getTime();
  const end = start + (s.duration_min || 60) * 60000;
  const now = Date.now();
  if (now > end) return "over";
  if (now >= start - 15 * 60000) return "soon";
  return "later";
}

/** Pre-filled only when all of these classes share one room; otherwise the server uses the student’s permanent link. */
export function sharedRoom(list: ClassSession[]): string {
  const urls = list.map((s) => s.meet_url ?? "");
  return urls.length > 1 && urls[0] && urls.every((u) => u === urls[0]) ? urls[0] : "";
}

export function isMeet(url: string) { return /meet\.google\.com\//.test(url); }

/** Turn a Google Docs / Slides / Sheets / Drive link into an embeddable preview URL. */
export function googleEmbed(url: string): string | null {
  const m = url.match(/docs\.google\.com\/(document|presentation|spreadsheets|forms)\/d\/(e\/)?([\w-]+)/);
  if (m) {
    const [, type, pub, id] = m;
    if (type === "forms") return `https://docs.google.com/forms/d/${pub ?? ""}${id}/viewform?embedded=true`;
    if (pub) return `https://docs.google.com/${type}/d/e/${id}/${type === "presentation" ? "embed" : "pub"}`;
    return `https://docs.google.com/${type}/d/${id}/preview`;
  }
  const d = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
  if (d) return `https://drive.google.com/file/d/${d[1]}/preview`;
  return null;
}

export function googleKind(url: string): string | null {
  if (/docs\.google\.com\/document/.test(url)) return "Google Doc";
  if (/docs\.google\.com\/presentation/.test(url)) return "Google Slides";
  if (/docs\.google\.com\/spreadsheets/.test(url)) return "Google Sheet";
  if (/docs\.google\.com\/forms/.test(url)) return "Google Form";
  if (/drive\.google\.com/.test(url)) return "Google Drive";
  return null;
}
