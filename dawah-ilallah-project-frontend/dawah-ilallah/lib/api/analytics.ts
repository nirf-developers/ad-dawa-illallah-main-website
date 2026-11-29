import { apiClient } from "@/lib/api-client";

/* ─── Shared ─────────────────────────────────────────────────────────────── */

export interface OfferingLabel {
  id: number;
  course_id: number;
  course_code: string;
  course_title: string;
  section_code: string | null;
  term: string | null;
  status: "draft" | "running" | "completed" | "cancelled";
  mode: string;
  label: string;
}

export interface OfferingMetrics {
  student_count: number;
  avg_score: number | null;
  attendance_rate: number | null;
  pending_grading: number;
  missing_submissions: number;
}

export interface RiskThresholds {
  attendance: number;
  missing: number;
  avg_score: number;
}

export type RiskReason = "low_attendance" | "missing_work" | "low_score";

/* ─── Teaching ───────────────────────────────────────────────────────────── */

export interface NextSession {
  id: number;
  course_offering_id: number;
  session_date: string;
  start_time: string | null;
  end_time: string | null;
  topic: string | null;
  class_type: string;
}

export interface Deadline {
  type: "assignment" | "exam";
  id: number;
  title: string;
  due_at: string;
}

export interface TeachingOffering extends OfferingLabel, OfferingMetrics {
  next_session: NextSession | null;
  upcoming_deadlines: Deadline[];
}

export interface TeachingOverview {
  scope: "mine" | "institution";
  can_view_all: boolean;
  totals: { offerings: number; students: number; pending_grading: number; sessions_today: number };
  results: TeachingOffering[];
}

export interface RosterStudent {
  student: { id: number; name: string; username: string; email: string };
  enrollment_id: number;
  enrollment_status: string;
  enrollment_date: string;
  attendance_rate: number | null;
  sessions_recorded: number;
  sessions_attended: number;
  assignments_due: number;
  assignments_submitted: number;
  assignments_missing: number;
  avg_score: number | null;
  graded_items: number;
  last_activity: string | null;
  risk_reasons: RiskReason[];
  at_risk: boolean;
}

export interface Roster {
  offering: OfferingLabel;
  summary: OfferingMetrics & { at_risk_count: number; roster_size: number };
  thresholds: RiskThresholds;
  results: RosterStudent[];
}

export async function getTeachingOverview(params: { all?: boolean } = {}) {
  const { data } = await apiClient.get<TeachingOverview>("/analytics/teaching/overview/", {
    params: params.all ? { all: 1 } : undefined,
  });
  return data;
}

export async function getRoster(offeringId: number | string) {
  const { data } = await apiClient.get<Roster>(`/analytics/teaching/offerings/${offeringId}/roster/`);
  return data;
}

/* ─── Grading queue ──────────────────────────────────────────────────────── */

export type QueueItemType = "assignment" | "exam";

export interface QueueItem {
  key: string;
  type: QueueItemType;
  id: number;
  parent_id: number;
  title: string;
  student: { id: number; name: string };
  offering: { id: number; label: string };
  submitted_at: string | null;
  due_at: string | null;
  late: boolean;
  overdue: boolean;
  max_marks: number | null;
  url: string;
}

export interface GradingQueue {
  scope: "mine" | "institution";
  can_view_all: boolean;
  counts: { total: number; assignment: number; exam: number; overdue: number };
  offerings: { id: number; label: string; count: number }[];
  sla_days: number;
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: QueueItem[];
}

export interface GradingQueueParams {
  offering?: number;
  type?: QueueItemType;
  overdue?: boolean;
  all?: boolean;
  order?: "oldest" | "newest";
  page?: number;
  page_size?: number;
}

export async function getGradingQueue(params: GradingQueueParams = {}) {
  const { data } = await apiClient.get<GradingQueue>("/analytics/grading-queue/", {
    params: {
      offering: params.offering,
      type: params.type,
      overdue: params.overdue ? 1 : undefined,
      all: params.all ? 1 : undefined,
      order: params.order,
      page: params.page,
      page_size: params.page_size,
    },
  });
  return data;
}

/* ─── Institution overview ───────────────────────────────────────────────── */

export interface Delta {
  current: number | null;
  previous: number | null;
}

export interface AnalyticsOverview {
  institution: number | null;
  range: { from: string; to: string; days: number; previous_from: string; previous_to: string };
  kpis: {
    students: number;
    active_enrollments: number;
    new_enrollments: Delta;
    pending_requests: number;
    pending_source: "requests" | "enrollments";
    revenue: { current: number; previous: number; pending_payments: number } | null;
    completion_rate: number | null;
    attendance_rate: Delta;
  };
  series: {
    enrollments_per_week: { week: string; count: number }[];
    attendance_per_week: { week: string; rate: number | null }[];
    revenue_per_month: { month: string; amount: number }[];
  };
  top_courses: {
    course_id: number;
    code: string;
    title: string;
    enrollments: number;
    new: number;
    completion_rate: number | null;
  }[];
  offering_health: (OfferingLabel & OfferingMetrics & { health: "good" | "watch" | "critical" })[];
  at_risk: {
    student: { id: number; name: string };
    offering: { id: number; label: string };
    attendance_rate: number | null;
    assignments_missing: number;
    avg_score: number | null;
    risk_reasons: RiskReason[];
    last_activity: string | null;
  }[];
  at_risk_total: number;
  thresholds: RiskThresholds;
}

export interface OverviewParams {
  days?: number;
  from?: string;
  to?: string;
  institution?: number;
}

export async function getAnalyticsOverview(params: OverviewParams = {}) {
  const { data } = await apiClient.get<AnalyticsOverview>("/analytics/overview/", { params });
  return data;
}

/* ─── Audit log ──────────────────────────────────────────────────────────── */

export interface AuditLogEntry {
  id: number;
  actor: { id: number; name: string; username: string } | null;
  institution: { id: number; name: string } | null;
  action: string;
  target_type: string;
  target_id: string;
  summary: string;
  changes: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface AuditLogPage {
  results: AuditLogEntry[];
  count: number;
  total_pages: number;
  page: number;
  page_size: number;
}

export interface AuditLogParams {
  page?: number;
  page_size?: number;
  actor?: number;
  action?: string;
  target_type?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}

export interface AuditLogFacets {
  actions: string[];
  action_prefixes: string[];
  target_types: string[];
  actors: { id: number; name: string; count: number }[];
}

const clean = (p: object) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== "" && v !== null));

export async function listAuditLogs(params: AuditLogParams = {}) {
  const { data } = await apiClient.get<AuditLogPage>("/analytics/audit-logs/", { params: clean(params) });
  return data;
}

export async function getAuditLogFacets() {
  const { data } = await apiClient.get<AuditLogFacets>("/analytics/audit-logs/facets/");
  return data;
}

/** Downloads the filtered audit log as CSV (cookie auth, so fetch through the client). */
export async function exportAuditLogs(params: AuditLogParams = {}) {
  const { page: _page, page_size: _size, ...filters } = params;
  void _page;
  void _size;
  const res = await apiClient.get<Blob>("/analytics/audit-logs/export/", {
    params: clean(filters),
    responseType: "blob",
  });
  const disposition = String(res.headers["content-disposition"] ?? "");
  const match = /filename="?([^";]+)"?/.exec(disposition);
  const filename = match?.[1] ?? "audit-log.csv";
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
