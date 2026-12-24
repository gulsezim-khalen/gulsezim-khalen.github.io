export type Role = "admin" | "student" | "none";
export const SECTIONS = ["Vocabulary", "Grammar", "Writing", "Speaking", "Listening", "Reading", "Practice"] as const;
export type Section = (typeof SECTIONS)[number];

export interface Profile {
  id: string; role: Role; username: string | null; full_name: string; email: string | null;
  avatar_url: string | null; bio: string | null; target_band: number | null; current_band: number | null;
  phone: string | null; created_at: string; course_weeks: number | null; course_start: string | null; mock_enabled: boolean; preview_of?: string | null; timezone?: string | null; is_owner?: boolean; teacher_id?: string | null; can_preview?: boolean; julyera_telegram_id?: number | null; password_set_at?: string | null; all_materials?: boolean;
}
export interface Lesson {
  course?: string;
  id: string; section: Section; title: string; topic: string; summary: string; body: string;
  class_date: string | null; meet_url: string | null; duration_min: number; position: number; created_at: string; updated_at: string;
}
export interface LessonLink { id: string; lesson_id: string; title: string; url: string; position: number }
export type TaskKind = "writing" | "questions" | "check" | "vocab" | "quiz" | "score";
export interface QuizQ { q: string; options?: string[]; answer: string; explain?: string }
export interface Task {
  id: string; lesson_id: string; kind: TaskKind; title: string; instructions: string;
  questions: string[]; min_words: number | null; position: number; images: string[]; quiz: QuizQ[]; skill?: "listening" | "reading" | null;
}
export type MaterialKind = "pdf" | "image" | "url" | "pptx" | "xlsx" | "docx" | "other" | "page";
export interface Material {
  after_class?: boolean; // students can open it only when the class is over
  course?: string;
  id: string; name: string; kind: MaterialKind; storage_path: string | null; url: string | null;
  size: number | null; mime: string | null; folder: string; created_at: string; html?: string | null;
}
export interface WritingDoc {
  id: string; student_id: string; task_id: string | null; title: string; ydoc: string | null;
  content_html: string; word_count: number; status: "draft" | "submitted" | "reviewed";
  submitted_html: string | null; submitted_at: string | null; updated_at: string; mock_id?: string | null;
}
export interface WritingReview {
  doc_id: string; band: number | null; task_response: number | null; coherence: number | null;
  lexical: number | null; grammar: number | null; feedback: string; reviewed_html: string | null;
  published: boolean; published_at: string | null;
}
export interface TaskAnswer {
  id: string; task_id: string; student_id: string; answers: string[]; done: boolean; submitted_at: string | null; score: number | null;
}
export const BANDS = [4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];

export function kindFromName(name: string, mime = ""): MaterialKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext) || mime.startsWith("image/")) return "image";
  if (["ppt", "pptx"].includes(ext)) return "pptx";
  if (["xls", "xlsx", "csv"].includes(ext)) return "xlsx";
  if (["doc", "docx"].includes(ext)) return "docx";
  return "other";
}

export interface ClassSession {
  id: string; student_id: string; lesson_id: string | null; auto_link: boolean;
  starts_at: string; duration_min: number; meet_url: string | null; note: string | null; created_at: string;
  section: Section | null; week: number | null; recording_url: string | null; completed: boolean;
}
export interface LessonAccess { student_id: string; lesson_id: string; week: number | null; due_at: string | null; completed: boolean }

export interface VocabItem {
  id: string; lesson_id: string; word: string; translation: string; ipa: string; example: string;
  audio_uk: string; audio_us: string; position: number; translation_kk: string;
}

export interface PracticeResult { id: string; student_id: string; book: number; test: number; skill: "listening" | "reading"; raw: number; band: number; week: number | null; created_at: string; task_id?: string | null }
export interface StudentWord { id: string; student_id: string; word: string; ru: string; kk: string; note: string; known: boolean; created_at: string }
export interface MockTest {
  id: string; student_id: string; title: string; scheduled_at: string | null; status: "open" | "submitted" | "graded";
  listening_book: number | null; listening_test: number | null; listening_raw: number | null; listening_band: number | null;
  reading_book: number | null; reading_test: number | null; reading_raw: number | null; reading_band: number | null;
  task1_prompt: string; task1_images: string[]; task2_prompt: string; task1_doc: string | null; task2_doc: string | null;
  speaking_part1: string[]; speaking_part2: string; speaking_part3: string[]; speaking_files: Record<string, string>;
  writing_band: number | null; speaking_band: number | null; overall_band: number | null; feedback: string;
  published: boolean; submitted_at: string | null; created_at: string;
}

export interface Assignment {
  id: string; title: string; instructions: string; due_at: string | null;
  lesson_id: string | null; material_id: string | null; created_at: string;
}
export interface AssignmentTarget {
  id: string; assignment_id: string; student_id: string; answer: string;
  submitted_at: string | null; feedback: string; reviewed_at: string | null;
}
export type HwStatus = "assigned" | "submitted" | "reviewed";
export const hwStatus = (t: Pick<AssignmentTarget, "submitted_at" | "reviewed_at">): HwStatus =>
  t.reviewed_at ? "reviewed" : t.submitted_at ? "submitted" : "assigned";
