import type { WritingReview } from "./types";

/** Writing is marked in two ways: an IELTS band (4.5–9) or, in General English, a mark from 1 to 5.
 *  Both are the average of four criteria kept in the same columns; `band` is filled only for IELTS. */
export const IELTS_CRITERIA: [keyof WritingReview, string][] = [
  ["task_response", "Task response / achievement"], ["coherence", "Coherence & cohesion"],
  ["lexical", "Lexical resource"], ["grammar", "Grammatical range & accuracy"],
];
export const GE_CRITERIA: [keyof WritingReview, string][] = [
  ["task_response", "Task"], ["coherence", "Organisation"], ["lexical", "Vocabulary"], ["grammar", "Grammar"],
];
export const MARKS = [1, 2, 3, 4, 5];
export const MARK_WORDS: Record<number, string> = { 1: "Try again", 2: "Needs work", 3: "Satisfactory", 4: "Good", 5: "Excellent" };
/** Columns to read when only the mark is needed */
export const MARK_COLS = "band,task_response,coherence,lexical,grammar";

type R = Partial<WritingReview> | null | undefined;
/** The General English mark: the average of the four criteria, half goes up (null until all four are set, or if it is an IELTS band). */
export function markOf(r: R): number | null {
  if (!r || r.band != null) return null;
  const v = GE_CRITERIA.map(([k]) => r[k] as number | null | undefined);
  if (v.some((x) => x == null || Number(x) > 5)) return null;
  return Math.round(v.reduce<number>((a, b) => a + Number(b), 0) / 4 + 1e-9);
}
/** "6.5" or "4/5" */
export const scoreText = (r: R) => (r?.band != null ? Number(r.band).toFixed(1) : markOf(r) != null ? `${markOf(r)}/5` : "");
