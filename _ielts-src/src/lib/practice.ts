// Cambridge IELTS practice (tests are taken on engnovate.com) + IELTS band conversion.

export type Skill = "listening" | "reading";

/** Week N of a course → Cambridge book & test: week 1 = Cambridge 10 Test 1, week 5 = Cambridge 11 Test 1 … up to Cambridge 21 Test 4. */
export function testForWeek(week: number) {
  const i = (Math.max(1, week) - 1) % 48;
  return { book: 10 + Math.floor(i / 4), test: (i % 4) + 1 };
}

export const engnovateUrl = (skill: Skill, book: number, test: number) =>
  `https://engnovate.com/ielts-${skill}-tests/cambridge-ielts-${book}-academic-${skill}-test-${test}/`;

const LISTENING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1], [0, 0]];
const READING: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [1, 1], [0, 0]];

/** Raw score out of 40 → band (Listening; Academic Reading). */
export function rawToBand(skill: Skill, raw: number) {
  const t = skill === "listening" ? LISTENING : READING;
  return t.find(([min]) => raw >= min)?.[1] ?? 0;
}

/** IELTS overall rounding: .25 rounds up to .5, .75 rounds up to the next whole band. */
export function overallBand(bands: (number | null | undefined)[]) {
  const b = bands.filter((x): x is number => typeof x === "number");
  if (!b.length) return null;
  const avg = b.reduce((s, x) => s + Number(x), 0) / b.length;
  const whole = Math.floor(avg), frac = avg - whole;
  return frac < 0.25 ? whole : frac < 0.75 ? whole + 0.5 : whole + 1;
}

/** Writing band: Task 2 counts twice as much as Task 1. */
export function writingBand(t1: number | null | undefined, t2: number | null | undefined) {
  if (t1 == null || t2 == null) return t2 ?? t1 ?? null;
  const v = (Number(t1) + 2 * Number(t2)) / 3;
  return Math.round(v * 2) / 2;
}

export const BOOKS = Array.from({ length: 12 }, (_, i) => 10 + i);
