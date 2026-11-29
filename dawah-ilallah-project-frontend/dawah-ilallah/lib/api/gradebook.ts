import { apiClient } from "@/lib/api-client";

export type ItemKind = "assignment" | "exam" | "assessment";
export type CellStatus = "graded" | "pending" | "late" | "returned" | "missing" | "upcoming";

export interface GradeItem {
    key: string;
    kind: ItemKind;
    id: number;
    offering_id: number;
    title: string;
    subtype: string;
    max_marks: number | null;
    weight_percent: number | null;
    effective_weight: number | null;
    due: string | null;
}

export interface GradeCell {
    status: CellStatus;
    score: number | null;
    raw_score: number | null;
    percent: number | null;
    is_late: boolean;
    submitted_at: string | null;
    graded_at: string | null;
    feedback: string;
    submission_id: number | null;
    released: boolean;
}

export interface CourseTotal {
    percent: number | null;
    letter: string | null;
    grade_point: number | null;
    completed_weight: number;
    counts: Record<CellStatus, number>;
}

export interface OfferingSummary {
    id: number;
    course_id: number;
    course_code: string;
    course_title: string;
    section_code: string | null;
    term: string;
    status: string;
    can_grade?: boolean;
}

export interface MyItem extends GradeItem, GradeCell {
    class_average_percent: number | null;
}

export interface MyCourse {
    enrollment_id: number;
    enrollment_status: string;
    offering: OfferingSummary;
    credit_hours: number | null;
    items: MyItem[];
    total: CourseTotal;
    class_average_percent: number | null;
    rank: number | null;
    class_size: number;
    published_result: {
        total_marks: number;
        grade: string;
        grade_point: number | null;
        result_status: string;
        published_at: string;
        remarks: string;
    } | null;
}

export interface MyBoard {
    generated_at: string;
    summary: {
        overall_percent: number | null;
        letter: string | null;
        gpa: number | null;
        items_graded: number;
        items_pending: number;
        items_missing: number;
        on_time_rate: number | null;
        submissions: number;
        courses: number;
    };
    grade_scale: { min_percent: number; letter: string; grade_point: number }[];
    pass_percent: number;
    courses: MyCourse[];
}

export interface MatrixStudent {
    id: number;
    full_name: string;
    username: string;
    profile_photo: string | null;
}

export interface MatrixColumn extends GradeItem {
    stats: {
        average_percent: number | null;
        highest_percent: number | null;
        lowest_percent: number | null;
        graded: number;
        submitted: number;
        needs_grading: number;
        missing: number;
    };
}

export interface Matrix {
    offering: OfferingSummary;
    columns: MatrixColumn[];
    rows: {
        student: MatrixStudent;
        cells: Record<string, GradeCell>;
        total: CourseTotal;
        missing: number;
        rank: number | null;
    }[];
    stats: { students: number; average_percent: number | null; missing_total: number; needs_grading: number };
    can_grade: boolean;
}

export interface GradingSubmission {
    id: number;
    submitted_at: string;
    text_answer: string;
    attachment: { id: number; original_filename: string; mime_type: string | null; size: number; url: string } | null;
    marks_obtained: string | null;
    feedback: string;
    graded_at: string | null;
    graded_by: string | null;
    revision: { note: string; requested_at: string; resubmitted_at: string | null; open: boolean } | null;
}

export interface GradingRosterRow {
    student: MatrixStudent;
    status: CellStatus;
    is_late: boolean;
    final_marks: number | null;
    percent: number | null;
    submission: GradingSubmission | null;
}

export interface AssignmentGrading {
    assignment: {
        id: number;
        title: string;
        description: string;
        type: string;
        max_marks: string;
        due_at: string;
        allow_late_submission: boolean;
        late_penalty_percent: string | null;
        instruction_file_url: string | null;
    };
    offering: OfferingSummary;
    can_grade: boolean;
    roster: GradingRosterRow[];
}

export interface BulkGradeEntry {
    submission: number;
    marks_obtained: string | null;
    feedback?: string;
}

export type LeaderboardScope = "offering" | "course" | "institution";
export type LeaderboardPeriod = "all" | "term" | "month";

export interface LeaderboardEntry {
    rank: number | null;
    user_id: number | null;
    name: string;
    avatar: string | null;
    anonymous: boolean;
    hidden_by_choice: boolean;
    is_me: boolean;
    score: number;
    breakdown: Record<string, number>;
}

export interface Leaderboard {
    scope: LeaderboardScope;
    period: LeaderboardPeriod;
    label: string;
    since?: string | null;
    participants: number;
    entries: LeaderboardEntry[];
    me: LeaderboardEntry | null;
    scoring: { points_per_percent: number; on_time_bonus: number; attendance_bonus_max: number };
}

export interface LeaderboardParams {
    scope: LeaderboardScope;
    period: LeaderboardPeriod;
    offering?: number;
    course?: number;
    limit?: number;
}

export async function getMyBoard() {
    return (await apiClient.get<MyBoard>("/gradebook/me/")).data;
}

export async function listGradebookOfferings() {
    return (await apiClient.get<OfferingSummary[]>("/gradebook/offerings/")).data;
}

export async function getOfferingMatrix(id: number) {
    return (await apiClient.get<Matrix>(`/gradebook/offerings/${id}/`)).data;
}

export async function downloadOfferingCsv(id: number) {
    const res = await apiClient.get<Blob>(`/gradebook/offerings/${id}/export.csv`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gradebook-${id}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

export async function calculateResults(id: number) {
    return (await apiClient.post<{ message: string; count: number }>(`/gradebook/offerings/${id}/calculate-results/`)).data;
}

export async function publishResults(id: number) {
    return (await apiClient.post<{ message: string; count: number }>(`/gradebook/offerings/${id}/publish-results/`)).data;
}

export async function getAssignmentGrading(id: number) {
    return (await apiClient.get<AssignmentGrading>(`/gradebook/assignments/${id}/grading/`)).data;
}

export async function bulkGrade(grades: BulkGradeEntry[]) {
    return (await apiClient.post<{ updated: number }>("/gradebook/submissions/grade/", { grades })).data;
}

export async function returnForRevision(submissionId: number, note: string) {
    return (await apiClient.post(`/gradebook/submissions/${submissionId}/return/`, { note })).data;
}

export async function resubmit(submissionId: number, payload: { text_answer?: string; attachment_file_id?: number }) {
    return (await apiClient.post(`/gradebook/submissions/${submissionId}/resubmit/`, payload)).data;
}

export async function getLeaderboard(params: LeaderboardParams) {
    return (await apiClient.get<Leaderboard>("/gradebook/leaderboard/", { params })).data;
}

export async function getLeaderboardPreference() {
    return (await apiClient.get<{ show_name: boolean }>("/gradebook/leaderboard/preference/")).data;
}

export async function setLeaderboardPreference(show_name: boolean) {
    return (await apiClient.put<{ show_name: boolean }>("/gradebook/leaderboard/preference/", { show_name })).data;
}
