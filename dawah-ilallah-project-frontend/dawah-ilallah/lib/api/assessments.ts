import { apiClient } from "@/lib/api-client";
import { CourseOffering } from "./course-offerings";
import { Enrollment } from "./enrollments";

export type AssessmentType = "ct" | "oral" | "midterm" | "final";
export type ResultStatus = "pass" | "fail" | "incomplete";

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

export interface Assessment {
    id: number;
    course_offering: number;
    course_offering_details?: CourseOffering;
    title: string;
    description: string;
    type: AssessmentType;
    assessment_date: string; // YYYY-MM-DD
    max_marks: string; // Decimal string
    weight_percent: string; // Decimal string
    created_at: string;
    updated_at: string;
}

export interface AssessmentResult {
    id: number;
    assessment: number;
    assessment_details?: Assessment;
    enrollment: number;
    enrollment_details?: Enrollment;
    marks_obtained: string; // Decimal string
    remarks?: string;
    created_at: string;
    updated_at: string;
}

export interface CourseResult {
    id: number;
    enrollment: number;
    enrollment_details?: Enrollment;
    total_marks: string; // Decimal string
    grade: string;
    grade_point: string; // Decimal string
    result_status: ResultStatus;
    remarks?: string;
    published_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface AssessmentParams {
    course_offering?: number;
    type?: AssessmentType;
    search?: string;
    ordering?: string;
}

export interface AssessmentResultParams {
    assessment?: number;
    enrollment?: number;
    ordering?: string;
}

export interface CourseResultParams {
    enrollment?: number;
    course_offering?: number; // If backend supports filtering by offering indirectly
}

// ASSESSMENTS
export async function listAssessments(params?: AssessmentParams) {
    const res = await apiClient.get<PaginatedResponse<Assessment>>("/academics/assessments/", { params });
    return res?.data;
}

export async function getAssessment(id: number) {
    const res = await apiClient.get<Assessment>(`/academics/assessments/${id}/`);
    return res?.data;
}

export async function createAssessment(payload: Partial<Assessment>) {
    const res = await apiClient.post<Assessment>("/academics/assessments/", payload);
    return res?.data;
}

export async function updateAssessment(id: number, payload: Partial<Assessment>) {
    const res = await apiClient.patch<Assessment>(`/academics/assessments/${id}/`, payload);
    return res?.data;
}

export async function deleteAssessment(id: number) {
    const res = await apiClient.delete(`/academics/assessments/${id}/`);
    return res?.data;
}

// ASSESSMENT RESULTS
export async function listAssessmentResults(params?: AssessmentResultParams) {
    const res = await apiClient.get<PaginatedResponse<AssessmentResult>>("/academics/assessment-results/", { params });
    return res?.data;
}

export async function createAssessmentResult(payload: Partial<AssessmentResult>) {
    const res = await apiClient.post<AssessmentResult>("/academics/assessment-results/", payload);
    return res?.data;
}

export async function updateAssessmentResult(id: number, payload: Partial<AssessmentResult>) {
    const res = await apiClient.patch<AssessmentResult>(`/academics/assessment-results/${id}/`, payload);
    return res?.data;
}

export async function bulkCreateAssessmentResults(payload: Partial<AssessmentResult>[]) {
    // Assuming backend supports bulk create or we loop. 
    // In this API pattern, usually a special endpoint or just loop.
    // I'll implement as individual calls for now OR a placeholder if special endpoint exists.
    return Promise.all(payload.map(item => createAssessmentResult(item)));
}

// COURSE RESULTS
export async function listCourseResults(params?: CourseResultParams) {
    const res = await apiClient.get<PaginatedResponse<CourseResult>>("/academics/course-results/", { params });
    return res?.data;
}

export async function createCourseResult(payload: Partial<CourseResult>) {
    const res = await apiClient.post<CourseResult>("/academics/course-results/", payload);
    return res?.data;
}

export async function calculateCourseResults(offeringId: number) {
    // Custom action usually. Assuming a POST to calculate.
    const res = await apiClient.post<{ message: string }>(`/academics/course-offerings/${offeringId}/calculate_results/`);
    return res?.data;
}

export async function publishCourseResults(offeringId: number) {
    const res = await apiClient.post<{ message: string }>(`/academics/course-offerings/${offeringId}/publish_results/`);
    return res?.data;
}
