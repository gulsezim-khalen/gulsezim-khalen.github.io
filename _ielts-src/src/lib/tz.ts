/** Time zones: every person sees times in their own zone; the teacher also sees the student's local time. */
export const myTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const city = (tz?: string | null) => (tz || myTz()).split("/").pop()!.replace(/_/g, " ");
const hm = (d: Date, tz: string) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const ymd = (d: Date, tz: string) => d.toLocaleDateString("en-CA", { timeZone: tz });

/** "23:00 in Almaty" (with "+1 day" / "−1 day" when the date differs) — or "" when it's the same time as mine. */
export function theirTime(at: string | Date, tz?: string | null) {
  if (!tz || tz === myTz()) return "";
  const d = new Date(at);
  const t = hm(d, tz);
  if (t === hm(d, myTz()) && ymd(d, tz) === ymd(d, myTz())) return "";
  const dd = Math.round((+new Date(ymd(d, tz)) - +new Date(ymd(d, myTz()))) / 864e5);
  return `${t}${dd > 0 ? " (+1 day)" : dd < 0 ? " (−1 day)" : ""} in ${city(tz)}`;
}

/** UTC offset label, e.g. "GMT+5". */
export function offset(tz: string) {
  try { return new Intl.DateTimeFormat("en-GB", { timeZone: tz, timeZoneName: "shortOffset" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? ""; }
  catch { return ""; }
}

export const ZONES: string[] = (() => {
  try { return (Intl as any).supportedValuesOf("timeZone") as string[]; }
  catch { return ["Europe/Rome", "Asia/Almaty", "Asia/Qyzylorda", "Asia/Aqtobe", "Asia/Aqtau", "Asia/Oral", "Asia/Tashkent", "Asia/Bishkek", "Europe/Moscow", "Europe/London", "Asia/Dubai", "UTC"]; }
})();
