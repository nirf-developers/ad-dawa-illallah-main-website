import { apiClient } from "@/lib/api-client";
import { User } from "./users";
import { ClassSession } from "./scheduling";

export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface AttendanceRecord {
    id: number;
    class_session: number;
    session_details?: ClassSession;
    student: number;
    student_details?: User;
    status: AttendanceStatus;
    check_in_time?: string;
    remarks?: string;
    marked_by?: number;
    created_at: string;
    updated_at: string;
}

export interface AttendanceParams {
    page?: number;
    page_size?: number;
    class_session?: number;
    /** Every record of one course offering (all its sessions) in one call. */
    course_offering?: number;
    student?: number;
    status?: AttendanceStatus;
    start_date?: string;
    end_date?: string;
    search?: string;
    ordering?: string;
}

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

export async function listAttendance(params?: AttendanceParams) {
    const res = await apiClient.get<PaginatedResponse<AttendanceRecord>>("/academics/attendance/", { params });
    return res?.data;
}

export async function createAttendance(payload: Partial<AttendanceRecord>) {
    const res = await apiClient.post<AttendanceRecord>("/academics/attendance/", payload);
    return res?.data;
}

export async function updateAttendance(id: number, payload: Partial<AttendanceRecord>) {
    const res = await apiClient.put<AttendanceRecord>(`/academics/attendance/${id}/`, payload);
    return res?.data;
}

export async function partialUpdateAttendance(id: number, payload: Partial<AttendanceRecord>) {
    const res = await apiClient.patch<AttendanceRecord>(`/academics/attendance/${id}/`, payload);
    return res?.data;
}

export async function deleteAttendance(id: number) {
    const res = await apiClient.delete(`/academics/attendance/${id}/`);
    return res?.data;
}

// Helper for bulk operations if supported, otherwise store will handle
