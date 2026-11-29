import { apiClient } from "@/lib/api-client";
import { Course } from "./courses";
import { User } from "./users";
import { AcademicTerm } from "./academic-terms";

export type CourseOfferingStatus = "draft" | "running" | "completed" | "cancelled";
export type CourseMode = "online" | "offline" | "hybrid";

export interface Instructor {
    id?: number;
    course_offering?: number;
    user: number;
    user_id?: number; // NEW: flat field from API, same as `user`
    name?: string; // NEW: flat field from API, instructor's full_name
    profile_picture?: string | null; // NEW: flat field from API
    role: "primary" | "assistant" | "guest";
    user_details?: User; // For display purposes
}

export interface CourseOffering {
    id: number;
    institution: number;
    course: number;
    course_details?: Course; // Expanded data (legacy)
    course_name?: string; // NEW: flat field from API
    academic_term: number;
    term_details?: AcademicTerm; // Expanded data (legacy)
    academic_term_name?: string; // NEW: flat field from API
    section_code: string;
    mode: CourseMode;
    max_students: number;
    current_enrollment?: number;
    coordinator?: number;
    primary_educator?: number;
    start_date: string;
    end_date: string;
    status: CourseOfferingStatus;
    instructors: Instructor[];
    is_instructor?: boolean; // NEW: true if the requesting user is an instructor of this offering
    created_at: string;
    updated_at: string;
}

export interface CourseOfferingParams {
    page?: number;
    page_size?: number;
    institution?: number;
    term?: number;
    course?: number;
    status?: string;
    academic_term?: number;
    mode?: string;
    search?: string;
    ordering?: string;
}

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

export async function listCourseOfferings(params?: CourseOfferingParams) {
    const res = await apiClient.get<PaginatedResponse<CourseOffering>>("/academics/course-offerings/", { params });
    return res?.data;
}

export async function getCourseOffering(id: number) {
    const res = await apiClient.get<CourseOffering>(`/academics/course-offerings/${id}/`);
    return res?.data;
}

export async function createCourseOffering(payload: Partial<CourseOffering>) {
    const res = await apiClient.post<CourseOffering>("/academics/course-offerings/", payload);
    return res?.data;
}

export async function updateCourseOffering(id: number, payload: Partial<CourseOffering>) {
    const res = await apiClient.put<CourseOffering>(`/academics/course-offerings/${id}/`, payload);
    return res?.data;
}

export async function partialUpdateCourseOffering(id: number, payload: Partial<CourseOffering>) {
    const res = await apiClient.patch<CourseOffering>(`/academics/course-offerings/${id}/`, payload);
    return res?.data;
}

export async function deleteCourseOffering(id: number) {
    const res = await apiClient.delete(`/academics/course-offerings/${id}/`);
    return res?.data;
}
