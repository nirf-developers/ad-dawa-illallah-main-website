import { apiClient } from "@/lib/api-client";
import { uploadAttachment } from "@/lib/api/uploads";

export type AssignmentType = "homework" | "ct" | "quiz" | "project";

export interface Assignment {
    id: number;
    course_offering: number;
    title: string;
    description: string;
    type: AssignmentType;
    max_marks: string; // Decimal string
    due_at: string; // ISO datetime
    allow_late_submission: boolean;
    late_penalty_percent?: string | null;
    instruction_file?: number | null; // FileUpload id
    created_at: string;
    updated_at: string;
}

export interface AssignmentSubmission {
    id: number;
    assignment: number;
    student: number;
    submitted_at: string;
    text_answer?: string;
    attachment?: number | null; // FileUpload id
    attachment_details?: {
        id: number;
        original_filename: string;
        url: string;
        mime_type?: string | null;
    } | null;
    marks_obtained?: string | null; // Decimal string
    feedback?: string | null;
    graded_by?: number | null;
    graded_at?: string | null;
    /** Late-penalty adjusted marks (server computed). */
    final_marks?: string | null;
    is_late?: boolean;
    /** Set when the instructor returned the work for revision. */
    revision?: {
        note: string;
        requested_at: string;
        resubmitted_at: string | null;
        open: boolean;
    } | null;
}

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

export interface AssignmentParams {
    page?: number;
    page_size?: number;
    course_offering?: number;
    /** ISO datetimes bounding `due_at` (inclusive). */
    due_after?: string;
    due_before?: string;
    search?: string;
    ordering?: string;
}

export interface SubmissionParams {
    page?: number;
    page_size?: number;
    assignment?: number;
    student?: number;
    search?: string;
    ordering?: string;
}

// ASSIGNMENTS
export async function listAssignments(params?: AssignmentParams) {
    const res = await apiClient.get<PaginatedResponse<Assignment>>("/academics/assignments/", { params });
    return res?.data;
}

export async function getAssignment(id: number) {
    const res = await apiClient.get<Assignment>(`/academics/assignments/${id}/`);
    return res?.data;
}

export async function createAssignment(payload: Partial<Assignment>) {
    const res = await apiClient.post<Assignment>("/academics/assignments/", payload);
    return res?.data;
}

export async function updateAssignment(id: number, payload: Partial<Assignment>) {
    const res = await apiClient.patch<Assignment>(`/academics/assignments/${id}/`, payload);
    return res?.data;
}

export async function deleteAssignment(id: number) {
    const res = await apiClient.delete(`/academics/assignments/${id}/`);
    return res?.data;
}

// SUBMISSIONS
export async function listSubmissions(params?: SubmissionParams) {
    const res = await apiClient.get<PaginatedResponse<AssignmentSubmission>>("/academics/assignment-submissions/", { params });
    return res?.data;
}

export interface SubmitAssignmentPayload {
    assignment: number;
    text_answer?: string;
    attachment_file?: File | null;
}

// Submits an assignment. When a file is attached, it's first uploaded via the
// presigned R2 upload flow (initiate -> PUT -> confirm), and the resulting
// FileUpload id is sent as `attachment_file_id`. Plain JSON is used when
// there's no attachment.
export async function createSubmission(payload: SubmitAssignmentPayload) {
    if (payload.attachment_file) {
        const uploaded = await uploadAttachment(
            payload.attachment_file,
            "assignment_submission",
            payload.assignment
        );
        const res = await apiClient.post<AssignmentSubmission>("/academics/assignment-submissions/", {
            assignment: payload.assignment,
            text_answer: payload.text_answer,
            attachment_file_id: uploaded.id,
        });
        return res?.data;
    }

    const res = await apiClient.post<AssignmentSubmission>("/academics/assignment-submissions/", {
        assignment: payload.assignment,
        text_answer: payload.text_answer,
    });
    return res?.data;
}

// Grading is a PATCH on the submission — marks_obtained/feedback only.
export async function gradeSubmission(id: number, payload: { marks_obtained?: string | null; feedback?: string }) {
    const res = await apiClient.patch<AssignmentSubmission>(`/academics/assignment-submissions/${id}/`, payload);
    return res?.data;
}

// Replaces the attachment on an existing submission. Uploads the new file via
// the presigned R2 flow first, then repoints the FK via `attachment_file_id`.
export async function replaceSubmissionAttachment(id: number, attachment_file: File, assignmentId: number) {
    const uploaded = await uploadAttachment(attachment_file, "assignment_submission", assignmentId);
    const res = await apiClient.patch<AssignmentSubmission>(`/academics/assignment-submissions/${id}/`, {
        attachment_file_id: uploaded.id,
    });
    return res?.data;
}
