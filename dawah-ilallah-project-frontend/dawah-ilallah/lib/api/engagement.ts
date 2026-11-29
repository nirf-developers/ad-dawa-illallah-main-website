import { apiClient } from "@/lib/api-client";

const BASE = "/engagement";

export type Paged<T> = {
  results: T[];
  count: number;
  total_pages: number;
  page: number;
  page_size: number;
  next: string | null;
  prev: string | null;
};

export type UserMini = { id: number; full_name: string; profile_photo: string | null };

/* ── Notifications ─────────────────────────────────────────────────────── */

export type NotificationKind =
  | "exam_published"
  | "exam_graded"
  | "exam_due"
  | "assignment_published"
  | "assignment_graded"
  | "assignment_due"
  | "enrollment_approved"
  | "enrollment_rejected"
  | "payment_recorded"
  | "announcement"
  | "qa_reply"
  | "result_published"
  | "certificate_issued"
  | "system";

export interface AppNotification {
  id: number;
  kind: NotificationKind | string;
  title: string;
  body: string;
  link: string;
  data: Record<string, unknown>;
  read_at: string | null;
  is_read: boolean;
  created_at: string;
}

export type NotificationFilters = { unread?: boolean; kind?: string; page?: number; page_size?: number };

export async function listNotifications(f: NotificationFilters = {}): Promise<Paged<AppNotification>> {
  const params: Record<string, string | number> = {};
  if (f.unread) params.unread = 1;
  if (f.kind) params.kind = f.kind;
  if (f.page) params.page = f.page;
  if (f.page_size) params.page_size = f.page_size;
  const { data } = await apiClient.get(`${BASE}/notifications/`, { params });
  return data;
}

export async function getUnreadCount(): Promise<number> {
  const { data } = await apiClient.get(`${BASE}/notifications/unread-count/`);
  return data.count ?? 0;
}

export async function markNotificationRead(id: number): Promise<AppNotification> {
  const { data } = await apiClient.post(`${BASE}/notifications/${id}/read/`);
  return data;
}

export async function markNotificationUnread(id: number): Promise<AppNotification> {
  const { data } = await apiClient.post(`${BASE}/notifications/${id}/unread/`);
  return data;
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  const { data } = await apiClient.post(`${BASE}/notifications/mark-all-read/`);
  return data;
}

export async function deleteNotification(id: number): Promise<void> {
  await apiClient.delete(`${BASE}/notifications/${id}/`);
}

export const EMAIL_GROUPS = ["assessments", "reminders", "enrollment", "announcements", "community", "system"] as const;
export type EmailGroup = (typeof EMAIL_GROUPS)[number];

export interface NotificationPreferences {
  email_enabled: boolean;
  email_groups: Record<EmailGroup, boolean>;
  updated_at?: string;
}

export async function getPreferences(): Promise<NotificationPreferences> {
  const { data } = await apiClient.get(`${BASE}/preferences/`);
  return data;
}

export async function updatePreferences(
  patch: Partial<{ email_enabled: boolean; email_groups: Partial<Record<EmailGroup, boolean>> }>
): Promise<NotificationPreferences> {
  const { data } = await apiClient.patch(`${BASE}/preferences/`, patch);
  return data;
}

/* ── Announcements ─────────────────────────────────────────────────────── */

export interface Announcement {
  id: number;
  institution: number;
  course_offering: number | null;
  offering_label: string | null;
  title: string;
  body: string;
  pinned: boolean;
  publish_at: string;
  send_email: boolean;
  author: UserMini | null;
  is_published: boolean;
  is_seen: boolean;
  seen_count: number | null;
  can_edit: boolean;
  created_at: string;
  updated_at: string;
}

export type AnnouncementInput = {
  title: string;
  body: string;
  course_offering: number | null;
  pinned: boolean;
  publish_at?: string;
  send_email: boolean;
};

export type AnnouncementFilters = { offering?: number; scope?: "institution"; page?: number; page_size?: number };

export async function listAnnouncements(f: AnnouncementFilters = {}): Promise<Paged<Announcement>> {
  const { data } = await apiClient.get(`${BASE}/announcements/`, { params: f });
  return data;
}

export async function createAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  const { data } = await apiClient.post(`${BASE}/announcements/`, input);
  return data;
}

export async function updateAnnouncement(id: number, input: Partial<AnnouncementInput>): Promise<Announcement> {
  const { data } = await apiClient.patch(`${BASE}/announcements/${id}/`, input);
  return data;
}

export async function deleteAnnouncement(id: number): Promise<void> {
  await apiClient.delete(`${BASE}/announcements/${id}/`);
}

export async function markAnnouncementSeen(id: number): Promise<void> {
  await apiClient.post(`${BASE}/announcements/${id}/seen/`);
}

export async function markAllAnnouncementsSeen(): Promise<void> {
  await apiClient.post(`${BASE}/announcements/seen-all/`);
}

export interface AnnouncementTargets {
  can_post: boolean;
  institution: boolean;
  offerings: { id: number; label: string; term: string }[];
}

export async function getAnnouncementTargets(): Promise<AnnouncementTargets> {
  const { data } = await apiClient.get(`${BASE}/announcements/targets/`);
  return data;
}

/* ── Lesson Q&A ────────────────────────────────────────────────────────── */

export interface LessonAnswer {
  id: number;
  question: number;
  body: string;
  author: UserMini;
  author_is_staff: boolean;
  upvotes: number;
  has_upvoted: boolean;
  is_accepted: boolean;
  is_hidden: boolean;
  is_mine: boolean;
  created_at: string;
  updated_at: string;
}

export interface LessonQuestion {
  id: number;
  content: number;
  title: string;
  body: string;
  author: UserMini;
  upvotes: number;
  has_upvoted: boolean;
  answer_count: number;
  accepted_answer: number | null;
  answers: LessonAnswer[];
  is_hidden: boolean;
  is_mine: boolean;
  can_accept: boolean;
  created_at: string;
  updated_at: string;
}

export type QAOrdering = "top" | "newest" | "unanswered";

export async function listQuestions(contentId: number, ordering: QAOrdering = "top"): Promise<Paged<LessonQuestion>> {
  const { data } = await apiClient.get(`${BASE}/questions/`, {
    params: { content: contentId, ordering, page_size: 100 },
  });
  return data;
}

export async function createQuestion(input: { content: number; title: string; body: string }): Promise<LessonQuestion> {
  const { data } = await apiClient.post(`${BASE}/questions/`, input);
  return data;
}

export async function updateQuestion(id: number, input: { title?: string; body?: string }): Promise<LessonQuestion> {
  const { data } = await apiClient.patch(`${BASE}/questions/${id}/`, input);
  return data;
}

export async function deleteQuestion(id: number): Promise<void> {
  await apiClient.delete(`${BASE}/questions/${id}/`);
}

export async function toggleQuestionUpvote(id: number): Promise<LessonQuestion> {
  const { data } = await apiClient.post(`${BASE}/questions/${id}/upvote/`);
  return data;
}

export async function acceptAnswer(questionId: number, answerId: number | null): Promise<LessonQuestion> {
  const { data } = await apiClient.post(`${BASE}/questions/${questionId}/accept/`, { answer: answerId });
  return data;
}

export async function hideQuestion(id: number, hidden: boolean): Promise<LessonQuestion> {
  const { data } = await apiClient.post(`${BASE}/questions/${id}/hide/`, { hidden });
  return data;
}

export async function createAnswer(input: { question: number; body: string }): Promise<LessonAnswer> {
  const { data } = await apiClient.post(`${BASE}/answers/`, input);
  return data;
}

export async function updateAnswer(id: number, body: string): Promise<LessonAnswer> {
  const { data } = await apiClient.patch(`${BASE}/answers/${id}/`, { body });
  return data;
}

export async function deleteAnswer(id: number): Promise<void> {
  await apiClient.delete(`${BASE}/answers/${id}/`);
}

export async function toggleAnswerUpvote(id: number): Promise<LessonAnswer> {
  const { data } = await apiClient.post(`${BASE}/answers/${id}/upvote/`);
  return data;
}

export async function hideAnswer(id: number, hidden: boolean): Promise<LessonAnswer> {
  const { data } = await apiClient.post(`${BASE}/answers/${id}/hide/`, { hidden });
  return data;
}

/* ── Course reviews ────────────────────────────────────────────────────── */

export interface CourseReview {
  id: number;
  course: number;
  student: UserMini;
  rating: number;
  text: string;
  is_hidden: boolean;
  is_mine: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewSummary {
  course: number;
  average: number | null;
  count: number;
  distribution: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface MyReviewState {
  can_review: boolean;
  can_moderate: boolean;
  review: CourseReview | null;
}

export async function listReviews(
  courseId: number,
  opts: { page?: number; rating?: number; include_hidden?: boolean } = {}
): Promise<Paged<CourseReview>> {
  const params: Record<string, string | number> = { course: courseId, page_size: 10 };
  if (opts.page) params.page = opts.page;
  if (opts.rating) params.rating = opts.rating;
  if (opts.include_hidden) params.include_hidden = 1;
  const { data } = await apiClient.get(`${BASE}/reviews/`, { params });
  return data;
}

export async function getReviewSummary(courseId: number): Promise<ReviewSummary> {
  const { data } = await apiClient.get(`${BASE}/reviews/summary/`, { params: { course: courseId } });
  return data;
}

export async function getMyReview(courseId: number): Promise<MyReviewState> {
  const { data } = await apiClient.get(`${BASE}/reviews/mine/`, { params: { course: courseId } });
  return data;
}

export async function createReview(input: { course: number; rating: number; text: string }): Promise<CourseReview> {
  const { data } = await apiClient.post(`${BASE}/reviews/`, input);
  return data;
}

export async function updateReview(id: number, input: { rating?: number; text?: string }): Promise<CourseReview> {
  const { data } = await apiClient.patch(`${BASE}/reviews/${id}/`, input);
  return data;
}

export async function deleteReview(id: number): Promise<void> {
  await apiClient.delete(`${BASE}/reviews/${id}/`);
}

export async function hideReview(id: number, hidden: boolean): Promise<CourseReview> {
  const { data } = await apiClient.post(`${BASE}/reviews/${id}/hide/`, { hidden });
  return data;
}

/** Extracts a readable message from a DRF error response. */
export function apiErrorMessage(err: unknown): string | null {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (!data) return null;
  if (typeof data === "string") return null;
  if (typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.detail === "string") return d.detail;
    for (const v of Object.values(d)) {
      if (Array.isArray(v) && typeof v[0] === "string") return v[0];
      if (typeof v === "string") return v;
    }
  }
  return null;
}
