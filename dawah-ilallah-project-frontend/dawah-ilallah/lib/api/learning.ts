import { apiClient } from "@/lib/api-client";

/* ── Types ─────────────────────────────────────────────────────────────── */

export type LessonStatus = "not_started" | "in_progress" | "completed";
export type LessonType = "video" | "text" | "quiz" | "assignment" | "exam";

export interface LessonProgressState {
  status: LessonStatus;
  progress_percent: number;
  last_position_seconds: number;
  completed_at: string | null;
}

export interface OutlineLesson {
  id: number;
  module: number;
  title: string;
  content_type: LessonType;
  duration_minutes: number | null;
  order: number;
  is_free: boolean;
  locked: boolean;
  content: string | null;
  file_url: string | null;
  video: { youtube_video_id: string; duration_seconds: number | null; ready: boolean } | null;
  progress: LessonProgressState;
}

export interface OutlineModule {
  id: number;
  title: string;
  description: string;
  order: number;
  total: number;
  completed: number;
  lessons: OutlineLesson[];
}

export interface NextLesson {
  id: number;
  title: string;
  content_type: LessonType;
  module_id: number;
  position_seconds: number;
}

export interface CourseSummary {
  total_lessons: number;
  completed_lessons: number;
  percent: number;
  last_activity: string | null;
  next_lesson: NextLesson | null;
}

export interface CourseOutline {
  course: { id: number; code: string; title: string; description: string; thumbnail_url: string };
  access: "full" | "preview";
  offering: { id: number; section_code: string; enrollment: number } | null;
  summary: CourseSummary;
  modules: OutlineModule[];
}

export interface ContinueItem extends CourseSummary {
  enrollment: number;
  course_offering: number;
  course: { id: number; code: string; title: string; thumbnail_url: string };
  term: string;
}

export interface LearningStats {
  streak_days: number;
  active_today: boolean;
  week_seconds: number;
  week: { date: string; seconds: number }[];
  total_seconds: number;
  lessons_completed: number;
  last_activity: string | null;
}

export interface LessonProgressRow extends LessonProgressState {
  id: number;
  content: number;
  module: number;
  course: number;
  duration_seconds: number | null;
  time_spent_seconds: number;
  started_at: string;
  updated_at: string;
}

export interface HeartbeatPayload {
  content: number;
  position_seconds?: number;
  duration_seconds?: number;
  delta_seconds?: number;
  progress_percent?: number;
}

export interface LessonNote {
  id: number;
  content: number;
  content_title: string;
  content_type: LessonType;
  course: number;
  course_title: string;
  body: string;
  video_seconds: number | null;
  created_at: string;
  updated_at: string;
}

export interface Bookmark {
  id: number;
  content: number;
  content_title: string;
  content_type: LessonType;
  course: number;
  course_title: string;
  label: string;
  created_at: string;
}

export interface Certificate {
  id: number;
  code: string;
  enrollment: number;
  course_offering: number;
  course: number;
  student: number;
  student_name: string;
  course_title: string;
  course_code: string;
  institution_name: string;
  term_name: string;
  issue_date: string;
  grade: string;
  completion_percent: number;
  is_revoked: boolean;
  revoked_at: string | null;
  revoked_reason: string;
  created_at: string;
}

export type EligibilityReason = "passed" | "completed" | "incomplete" | "result_not_passed" | "enrollment_inactive";

export interface EligibilityRow {
  enrollment: number;
  status: string;
  student: { id: number; full_name: string; username: string };
  completion_percent: number;
  result: { grade: string; result_status: string } | null;
  eligible: boolean;
  reason: EligibilityReason;
  certificate: { id: number; code: string; is_revoked: boolean; issue_date: string } | null;
}

export interface EligibilityResponse {
  course_offering: { id: number; course_title: string; course_code: string };
  results: EligibilityRow[];
}

export interface IssueResponse {
  issued: Certificate[];
  skipped: { enrollment: number; reason: EligibilityReason }[];
  unchanged: number[];
}

export type PublicCertificate =
  | { code: string; status: "valid"; student_name: string; course_title: string; institution_name: string; issue_date: string }
  | { code: string; status: "revoked" };

type Paged<T> = { results?: T[] } | T[] | undefined;
export const rows = <T,>(data: Paged<T>): T[] => (Array.isArray(data) ? data : data?.results ?? []);

const BASE = "/learning";

/* ── Player / progress ─────────────────────────────────────────────────── */

export async function getCourseOutline(courseId: number) {
  return (await apiClient.get<CourseOutline>(`${BASE}/courses/${courseId}/`)).data;
}

export async function sendHeartbeat(payload: HeartbeatPayload) {
  return (await apiClient.post<LessonProgressRow>(`${BASE}/progress/heartbeat/`, payload)).data;
}

export async function markLessonComplete(content: number) {
  return (await apiClient.post<LessonProgressRow>(`${BASE}/progress/complete/`, { content })).data;
}

export async function markLessonIncomplete(content: number) {
  return (await apiClient.post<LessonProgressRow>(`${BASE}/progress/incomplete/`, { content })).data;
}

export async function getContinueLearning() {
  return (await apiClient.get<ContinueItem[]>(`${BASE}/continue/`)).data;
}

export async function getLearningStats() {
  return (await apiClient.get<LearningStats>(`${BASE}/stats/`)).data;
}

/* ── Notes / bookmarks ─────────────────────────────────────────────────── */

export async function listNotes(params: { content?: number; course?: number }) {
  const res = await apiClient.get<Paged<LessonNote>>(`${BASE}/notes/`, { params: { ...params, page_size: 200 } });
  return rows(res.data);
}

export async function createNote(payload: { content: number; body: string; video_seconds?: number | null }) {
  return (await apiClient.post<LessonNote>(`${BASE}/notes/`, payload)).data;
}

export async function updateNote(id: number, payload: { body?: string; video_seconds?: number | null }) {
  return (await apiClient.patch<LessonNote>(`${BASE}/notes/${id}/`, payload)).data;
}

export async function deleteNote(id: number) {
  await apiClient.delete(`${BASE}/notes/${id}/`);
}

export async function listBookmarks(params: { course?: number; content?: number }) {
  const res = await apiClient.get<Paged<Bookmark>>(`${BASE}/bookmarks/`, { params: { ...params, page_size: 200 } });
  return rows(res.data);
}

export async function createBookmark(content: number, label = "") {
  return (await apiClient.post<Bookmark>(`${BASE}/bookmarks/`, { content, label })).data;
}

export async function deleteBookmark(id: number) {
  await apiClient.delete(`${BASE}/bookmarks/${id}/`);
}

/* ── Certificates ──────────────────────────────────────────────────────── */

export async function listCertificates(params?: { mine?: boolean; course_offering?: number; revoked?: boolean }) {
  const res = await apiClient.get<Paged<Certificate>>(`${BASE}/certificates/`, {
    params: {
      page_size: 200,
      mine: params?.mine ? 1 : undefined,
      course_offering: params?.course_offering,
      revoked: params?.revoked === undefined ? undefined : String(params.revoked),
    },
  });
  return rows(res.data);
}

export async function getCertificate(id: number) {
  return (await apiClient.get<Certificate>(`${BASE}/certificates/${id}/`)).data;
}

export async function getEligibility(courseOffering: number) {
  return (
    await apiClient.get<EligibilityResponse>(`${BASE}/certificates/eligibility/`, {
      params: { course_offering: courseOffering },
    })
  ).data;
}

export async function issueCertificates(payload: { enrollments?: number[]; course_offering?: number; force?: boolean }) {
  return (await apiClient.post<IssueResponse>(`${BASE}/certificates/issue/`, payload)).data;
}

export async function revokeCertificate(id: number, reason = "") {
  return (await apiClient.post<Certificate>(`${BASE}/certificates/${id}/revoke/`, { reason })).data;
}

/** Public - works without a session. Resolves to `null` when the code doesn't exist. */
export async function verifyCertificate(code: string): Promise<PublicCertificate | null> {
  try {
    return (await apiClient.get<PublicCertificate>(`${BASE}/verify/${encodeURIComponent(code)}/`)).data;
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 404) return null;
    throw err;
  }
}
