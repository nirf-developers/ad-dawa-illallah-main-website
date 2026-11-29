import { apiClient } from "@/lib/api-client";

/* ─── Shared types ───────────────────────────────────────────────────────── */

export type QuestionType =
  | "mcq"
  | "checkbox"
  | "dropdown"
  | "true_false"
  | "short"
  | "paragraph"
  | "scale"
  | "file";

export const QUESTION_TYPES: QuestionType[] = [
  "mcq",
  "checkbox",
  "dropdown",
  "true_false",
  "short",
  "paragraph",
  "scale",
  "file",
];

export const CHOICE_TYPES: QuestionType[] = ["mcq", "checkbox", "dropdown", "true_false"];

export type ExamStatus = "draft" | "published" | "closed";
export type ResultsVisibility = "immediate" | "after_close" | "manual";
export type AttemptStatus = "in_progress" | "submitted" | "graded";
export type StudentExamState =
  | "in_progress"
  | "open"
  | "upcoming"
  | "graded"
  | "submitted"
  | "missed"
  | "closed";

export interface Paged<T> {
  results: T[];
  count: number;
  total_pages?: number;
  page?: number;
  page_size?: number;
}

export function rowsOf<T>(data: Paged<T> | T[] | undefined | null): T[] {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results ?? [];
}

export interface QuestionOption {
  id?: number;
  text: string;
  is_correct: boolean;
  order?: number;
}

export interface QuestionConfig {
  accepted_answers?: string[];
  case_sensitive?: boolean;
  min?: number;
  max?: number;
  min_label?: string;
  max_label?: string;
  correct_value?: number | null;
  max_files?: number;
  allowed_types?: string[];
  [key: string]: unknown;
}

export interface Question {
  id: number;
  exam: number | null;
  section: number | null;
  bank: number | null;
  type: QuestionType;
  prompt: string;
  help_text: string;
  required: boolean;
  marks: string;
  partial_credit: boolean;
  negative_marks: string;
  config: QuestionConfig;
  explanation: string;
  order: number;
  options: QuestionOption[];
}

export type QuestionInput = Partial<Omit<Question, "id" | "marks" | "negative_marks">> & {
  marks?: number | string;
  negative_marks?: number | string;
};

export interface ExamSection {
  id: number;
  exam: number;
  title: string;
  description: string;
  order: number;
}

export interface AttemptCounts {
  in_progress: number;
  submitted: number;
  graded: number;
  needs_review: number;
}

export interface Exam {
  id: number;
  institution: number;
  course_offering: number;
  offering_label: string;
  course_title: string;
  title: string;
  description: string;
  instructions: string;
  status: ExamStatus;
  opens_at: string | null;
  closes_at: string | null;
  duration_minutes: number | null;
  max_attempts: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  questions_per_attempt: number | null;
  total_marks: string;
  pass_marks: string | null;
  weight_percent: string | null;
  results_visibility: ResultsVisibility;
  results_published: boolean;
  show_correct_answers: boolean;
  share_token: string | null;
  question_count: number;
  counts: AttemptCounts | null;
  can_manage: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExamDetail extends Exam {
  sections: ExamSection[];
  questions: Question[];
}

export type ExamInput = Partial<
  Pick<
    Exam,
    | "course_offering"
    | "title"
    | "description"
    | "instructions"
    | "opens_at"
    | "closes_at"
    | "duration_minutes"
    | "max_attempts"
    | "shuffle_questions"
    | "shuffle_options"
    | "questions_per_attempt"
    | "results_visibility"
    | "show_correct_answers"
  >
> & { pass_marks?: number | string | null; weight_percent?: number | string | null };

export interface QuestionBank {
  id: number;
  institution: number;
  course: number | null;
  course_title: string;
  name: string;
  description: string;
  question_count: number;
  created_at: string;
}

/* ─── Staff: exams ───────────────────────────────────────────────────────── */

export async function listExams(params?: Record<string, unknown>) {
  const res = await apiClient.get<Paged<Exam>>("/exams/exams/", { params: { page_size: 100, ...params } });
  return res.data;
}

export async function getExam(id: number) {
  const res = await apiClient.get<ExamDetail>(`/exams/exams/${id}/`);
  return res.data;
}

export async function createExam(payload: ExamInput) {
  const res = await apiClient.post<Exam>("/exams/exams/", payload);
  return res.data;
}

export async function updateExam(id: number, payload: ExamInput) {
  const res = await apiClient.patch<Exam>(`/exams/exams/${id}/`, payload);
  return res.data;
}

export async function deleteExam(id: number) {
  await apiClient.delete(`/exams/exams/${id}/`);
}

export type ExamAction =
  | "publish"
  | "unpublish"
  | "close"
  | "reopen"
  | "release-results"
  | "hide-results"
  | "duplicate";

export async function runExamAction(id: number, action: ExamAction) {
  const res = await apiClient.post<Exam>(`/exams/exams/${id}/${action}/`);
  return res.data;
}

export async function createShareLink(id: number, regenerate = false) {
  const res = await apiClient.post<{ share_token: string; path: string }>(`/exams/exams/${id}/share-link/`, {
    regenerate,
  });
  return res.data;
}

export async function reorderExam(
  id: number,
  payload: { sections?: number[]; questions: { id: number; section: number | null }[] }
) {
  await apiClient.post(`/exams/exams/${id}/reorder/`, payload);
}

export async function importQuestions(
  id: number,
  payload: { bank?: number; question_ids?: number[]; section?: number | null }
) {
  const res = await apiClient.post<Question[]>(`/exams/exams/${id}/import-questions/`, payload);
  return res.data;
}

export interface QuestionAnalytics {
  id: number;
  prompt: string;
  type: QuestionType;
  marks: number;
  responses: number;
  correct: number;
  correct_pct: number | null;
  needs_review: number;
  avg_marks: number | null;
  options: { id: number; text: string; is_correct: boolean; count: number }[];
  scale: { value: number; count: number }[];
}

export interface ExamAnalytics {
  counts: AttemptCounts & { enrolled: number; not_started: number };
  score: {
    graded: number;
    average: number | null;
    average_percent: number | null;
    highest: number | null;
    lowest: number | null;
    passed: number | null;
    pass_rate: number | null;
    distribution: { range: string; count: number }[];
  };
  questions: QuestionAnalytics[];
}

export async function getExamAnalytics(id: number) {
  const res = await apiClient.get<ExamAnalytics>(`/exams/exams/${id}/analytics/`);
  return res.data;
}

/* ─── Staff: sections & questions ────────────────────────────────────────── */

export async function createSection(payload: { exam: number; title: string; description?: string }) {
  const res = await apiClient.post<ExamSection>("/exams/sections/", payload);
  return res.data;
}

export async function updateSection(id: number, payload: Partial<Pick<ExamSection, "title" | "description">>) {
  const res = await apiClient.patch<ExamSection>(`/exams/sections/${id}/`, payload);
  return res.data;
}

export async function deleteSection(id: number) {
  await apiClient.delete(`/exams/sections/${id}/`);
}

export async function createQuestion(payload: QuestionInput) {
  const res = await apiClient.post<Question>("/exams/questions/", payload);
  return res.data;
}

export async function updateQuestion(id: number, payload: QuestionInput) {
  const res = await apiClient.patch<Question>(`/exams/questions/${id}/`, payload);
  return res.data;
}

export async function deleteQuestion(id: number) {
  await apiClient.delete(`/exams/questions/${id}/`);
}

export async function duplicateQuestion(id: number) {
  const res = await apiClient.post<Question>(`/exams/questions/${id}/duplicate/`);
  return res.data;
}

export async function copyQuestionToBank(id: number, bank: number) {
  const res = await apiClient.post<Question>(`/exams/questions/${id}/copy-to-bank/`, { bank });
  return res.data;
}

export async function listBankQuestions(bank: number, search?: string) {
  const res = await apiClient.get<Question[]>("/exams/questions/", { params: { bank, search } });
  return res.data;
}

/* ─── Staff: banks ───────────────────────────────────────────────────────── */

export async function listBanks(params?: Record<string, unknown>) {
  const res = await apiClient.get<Paged<QuestionBank>>("/exams/banks/", { params: { page_size: 100, ...params } });
  return res.data;
}

export async function createBank(payload: { name: string; description?: string; course?: number | null }) {
  const res = await apiClient.post<QuestionBank>("/exams/banks/", payload);
  return res.data;
}

export async function updateBank(id: number, payload: { name?: string; description?: string; course?: number | null }) {
  const res = await apiClient.patch<QuestionBank>(`/exams/banks/${id}/`, payload);
  return res.data;
}

export async function deleteBank(id: number) {
  await apiClient.delete(`/exams/banks/${id}/`);
}

/* ─── Staff: grading ─────────────────────────────────────────────────────── */

export interface StudentMini {
  id: number;
  full_name: string;
  username: string;
  email?: string | null;
}

export interface AttemptRow {
  id: number;
  exam: number;
  exam_title: string;
  student: StudentMini;
  attempt_number: number;
  status: AttemptStatus;
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  auto_submitted: boolean;
  time_taken_seconds: number | null;
  auto_score: string;
  manual_score: string;
  score: string | null;
  max_score: string;
  percent: number | null;
  needs_review: boolean;
  ungraded_count: number;
  graded_at: string | null;
}

export async function listAttempts(params: Record<string, unknown>) {
  const res = await apiClient.get<Paged<AttemptRow>>("/exams/attempts/", {
    params: { page_size: 200, ...params },
  });
  return res.data;
}

export interface KeyedQuestion {
  id: number;
  section: number | null;
  type: QuestionType;
  prompt: string;
  help_text: string;
  required: boolean;
  marks: string;
  negative_marks: string;
  config: QuestionConfig;
  options: { id: number; text: string; is_correct?: boolean }[];
  explanation?: string;
  accepted_answers?: string[];
  correct_value?: number | null;
}

export interface AttachmentInfo {
  id: number;
  name: string;
  size: number;
  mime_type: string;
}

export interface AnswerRow {
  id: number;
  question: number;
  selected_options: number[];
  text_answer: string;
  scale_value: number | null;
  attachment_ids: number[];
  attachments?: AttachmentInfo[];
  flagged?: boolean;
  saved_at: string;
  marks_awarded?: string | null;
  is_correct?: boolean | null;
  needs_review?: boolean;
  feedback?: string;
  manually_graded?: boolean;
}

export interface AttemptDetail extends AttemptRow {
  feedback: string;
  graded_by: string | null;
  exam_detail: {
    id: number;
    title: string;
    total_marks: string;
    pass_marks: string | null;
    results_published: boolean;
    results_visibility: ResultsVisibility;
  };
  items: { question: KeyedQuestion; section: { id: number; title: string } | null; answer: AnswerRow | null }[];
  navigation: {
    prev: number | null;
    next: number | null;
    next_ungraded: number | null;
    position: number | null;
    total: number;
  };
}

export async function getAttempt(id: number) {
  const res = await apiClient.get<AttemptDetail>(`/exams/attempts/${id}/`);
  return res.data;
}

export async function gradeAttempt(
  id: number,
  payload: { answers?: { id: number; marks_awarded: number | string | null; feedback?: string }[]; feedback?: string }
) {
  const res = await apiClient.post<AttemptDetail>(`/exams/attempts/${id}/grade/`, payload);
  return res.data;
}

export async function finalizeAttempt(id: number, payload: { feedback?: string; force?: boolean }) {
  const res = await apiClient.post<AttemptDetail>(`/exams/attempts/${id}/finalize/`, payload);
  return res.data;
}

/* ─── Student ────────────────────────────────────────────────────────────── */

export interface StudentExam {
  id: number;
  title: string;
  description: string;
  instructions: string;
  course_title: string;
  course_code: string;
  course_offering: number;
  opens_at: string | null;
  closes_at: string | null;
  duration_minutes: number | null;
  max_attempts: number;
  attempts_used: number;
  attempts_left: number;
  total_marks: string;
  pass_marks: string | null;
  question_count: number | null;
  results_visibility: ResultsVisibility;
  state: StudentExamState;
  current_attempt: number | null;
  current_deadline: string | null;
  latest_attempt: number | null;
  latest_status: AttemptStatus | null;
  score: string | null;
  max_score: string | null;
  result_visible: boolean;
  server_now: string;
}

export interface StudentExamDetail extends StudentExam {
  attempts: {
    id: number;
    attempt_number: number;
    status: AttemptStatus;
    started_at: string;
    submitted_at: string | null;
    auto_submitted: boolean;
    score: string | null;
    max_score: string;
  }[];
}

export async function listMyExams() {
  const res = await apiClient.get<StudentExam[]>("/exams/my-exams/");
  return res.data;
}

export async function getMyExam(id: number) {
  const res = await apiClient.get<StudentExamDetail>(`/exams/my-exams/${id}/`);
  return res.data;
}

export async function startExam(id: number) {
  const res = await apiClient.post<{ attempt_id: number; created: boolean }>(`/exams/my-exams/${id}/start/`);
  return res.data;
}

export async function resolveShareToken(token: string) {
  const res = await apiClient.get<{ exam_id: number; title: string }>(`/exams/my-exams/share/${token}/`);
  return res.data;
}

export interface TakingAttempt {
  id: number;
  exam: {
    id: number;
    title: string;
    instructions: string;
    duration_minutes: number | null;
    total_marks: string;
    pass_marks: string | null;
    show_correct_answers: boolean;
    results_visibility: ResultsVisibility;
    course_title: string;
  };
  attempt_number: number;
  status: AttemptStatus;
  started_at: string;
  deadline_at: string | null;
  submitted_at: string | null;
  auto_submitted: boolean;
  server_now: string;
  result_visible: boolean;
  score: string | null;
  max_score: string;
  passed: boolean | null;
  feedback: string;
  sections: { id: number; title: string; description: string }[];
  questions: KeyedQuestion[];
  answers: AnswerRow[];
}

export interface AttemptSummaryRow {
  id: number;
  attempt_number: number;
  status: AttemptStatus;
  submitted_at: string | null;
  score: string | null;
  max_score: string;
}

export async function getTakingAttempt(id: number) {
  const res = await apiClient.get<TakingAttempt>(`/exams/my-attempts/${id}/`);
  return res.data;
}

export async function getMyResult(examId: number, attemptId?: number) {
  const res = await apiClient.get<TakingAttempt & { attempts: AttemptSummaryRow[] }>(
    `/exams/my-exams/${examId}/result/`,
    { params: attemptId ? { attempt: attemptId } : undefined }
  );
  return res.data;
}

export interface AnswerInput {
  question: number;
  selected_options?: number[];
  text_answer?: string;
  scale_value?: number | null;
  attachment_ids?: number[];
  flagged?: boolean;
}

export async function saveAnswers(attemptId: number, answers: AnswerInput[]) {
  const res = await apiClient.patch<{ saved_at: string; server_now: string; deadline_at: string | null }>(
    `/exams/my-attempts/${attemptId}/answers/`,
    { answers }
  );
  return res.data;
}

export async function submitAttempt(attemptId: number, answers?: AnswerInput[]) {
  const res = await apiClient.post<TakingAttempt>(`/exams/my-attempts/${attemptId}/submit/`, { answers });
  return res.data;
}

/**
 * Upload a file answer through the shared presigned-URL flow.
 * The files app must accept used_for "exam_answer" (entity_id = attempt id).
 */
export async function uploadExamAnswerFile(file: File, attemptId: number) {
  const initiate = await apiClient.post<{ file_id: number; upload_url: string }>("/files/initiate-upload/", {
    filename: file.name,
    content_type: file.type,
    size_bytes: file.size,
    used_for: "exam_answer",
    entity_id: attemptId,
  });
  const put = await fetch(initiate.data.upload_url, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!put.ok) throw new Error("upload_failed");
  const confirm = await apiClient.post<AttachmentInfo & { original_filename: string; size_bytes: number }>(
    `/files/confirm-upload/${initiate.data.file_id}/`
  );
  return {
    id: confirm.data.id,
    name: confirm.data.original_filename,
    size: confirm.data.size_bytes,
    mime_type: confirm.data.mime_type,
  } as AttachmentInfo;
}

/** Pull the most useful message out of a DRF error response. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return String(data[0] ?? fallback);
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.detail === "string") return obj.detail;
    for (const value of Object.values(obj)) {
      if (typeof value === "string") return value;
      if (Array.isArray(value) && value.length) {
        const first = value[0];
        return typeof first === "string" ? first : fallback;
      }
    }
  }
  return fallback;
}
