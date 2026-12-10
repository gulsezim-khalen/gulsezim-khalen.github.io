import type { Lesson } from "./types";

const gcalDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Link that opens Google Calendar with the class pre-filled. */
export function calendarLink(l: Lesson) {
  if (!l.class_date) return null;
  const start = new Date(l.class_date);
  const end = new Date(start.getTime() + (l.duration_min || 60) * 60000);
  const page = `${location.origin}${location.pathname}#/lessons/${l.id}`;
  const details = [
    l.summary,
    l.meet_url ? `Google Meet: ${l.meet_url}` : "",
    `Homework before class: ${page}`,
  ].filter(Boolean).join("\n\n");
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `IELTS ${l.section}: ${l.title}`,
    dates: `${gcalDate(start)}/${gcalDate(end)}`,
    details,
    location: l.meet_url || "",
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** "soon" = from 15 min before start until the end of class. */
export function classState(l: Lesson): "none" | "later" | "soon" | "over" {
  if (!l.class_date) return "none";
  const start = new Date(l.class_date).getTime();
  const end = start + (l.duration_min || 60) * 60000;
  const now = Date.now();
  if (now > end) return "over";
  if (now >= start - 15 * 60000) return "soon";
  return "later";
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
