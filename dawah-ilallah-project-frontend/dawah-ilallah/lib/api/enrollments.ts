import { apiClient } from "@/lib/api-client";
import { User } from "./users";
import { Course } from "./courses";
import { AcademicTerm } from "./academic-terms";
import { CourseOffering } from "./course-offerings";

export type EnrollmentStatus = "enrolled" | "dropped" | "completed" | "failed";

export interface StudentInfo {
    id: number;
    username: string;
    full_name: string;
    email: string;
    profile_photo?: string;
}

export interface Enrollment {
    id: number;
    course_offering: {
        id: number;
        course: Course;
        academic_term: number | AcademicTerm;
        section_code: string;
        mode: string;
        start_date: string;
        end_date: string;
        status: string;
    };
    student: number | StudentInfo; // GET returns nested object, POST sends number
    student_details?: User; // legacy
    enrollment_date: string;
    status: "pending" | "active" | "completed" | "dropped" | "failed";
    enrollment_source: "self" | "admin" | "coordinator";
    remarks?: string;
    created_at: string;
    updated_at: string;
}

export interface EnrollmentParams {
    page?: number;
    page_size?: number;
    course_offering?: number;
    student?: number;
    status?: string;
    enrollment_source?: string;
    search?: string; // Search by student name/username
    ordering?: string;
}

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

export async function listEnrollments(params?: EnrollmentParams) {
    const res = await apiClient.get<PaginatedResponse<Enrollment>>("/academics/course-enrollments/", { params });
    return res?.data;
}

export async function getMyCourses(status?: string) {
    const params = status !== undefined ? { status } : {};
    const res = await apiClient.get<PaginatedResponse<Enrollment>>("/academics/my-courses/", { params });
    return res?.data;
}

export async function getEnrollment(id: number) {
    const res = await apiClient.get<Enrollment>(`/academics/course-enrollments/${id}/`);
    return res?.data;
}

export async function createEnrollment(payload: Partial<Enrollment>) {
    const res = await apiClient.post<Enrollment>("/academics/course-enrollments/", payload);
    return res?.data;
}

export async function updateEnrollment(id: number, payload: Partial<Enrollment>) {
    const res = await apiClient.put<Enrollment>(`/academics/course-enrollments/${id}/`, payload);
    return res?.data;
}

export async function partialUpdateEnrollment(id: number, payload: Partial<Enrollment>) {
    const res = await apiClient.patch<Enrollment>(`/academics/course-enrollments/${id}/`, payload);
    return res?.data;
}

export async function deleteEnrollment(id: number) {
    const res = await apiClient.delete(`/academics/course-enrollments/${id}/`);
    return res?.data;
}

// Bulk enrollment helper if backend supports it or strictly one-by-one
export async function bulkEnroll(payload: { course_offering: number, students: number[] }) {
    // Assuming a custom endpoint for bulk enrollment exists or we iterate. 
    // If not existing, we can add a TODO or implement iteration in client/store.
    // For now, let's assume we iterate in the store for safety unless we have a bulk endpoint.
    // But a bulk_create endpoint is efficient.
    const res = await apiClient.post<{ created: number, errors: any[] }>("/academics/course-enrollments/bulk_enroll/", payload);
    return res?.data;
}
