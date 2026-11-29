import { apiClient } from "@/lib/api-client";
import { CourseOffering } from "./course-offerings";

export type DayOfWeek = "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
export const WeekDay = { "sunday": 0, "monday": 1, "tuesday": 2, "wednesday": 3, "thursday": 4, "friday": 5, "saturday": 6 }
export const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type SessionStatus = "scheduled" | "cancelled" | "completed";
export type ClassType = "lecture" | "exam" | "workshop" | "other";
export type RoutineClassType = "lecture" | "tutorial" | "qa";

export interface PaginatedResponse<T> {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
}

// ─── Weekly Routine ─────────────────────────────────────────────────────────

export interface RoutineSlot {
    id: number;
    weekly_routine: number;
    course_offering: number;
    course_code?: string;
    course_title?: string;
    section_code?: string;
    weekday: number; // 0=Sunday..6=Saturday
    weekday_display?: string;
    start_time: string; // HH:MM:SS
    end_time: string;   // HH:MM:SS
    class_type: RoutineClassType;
    location?: string | null;
    zoom_link?: string | null;
    youtube_link?: string | null;
}

export interface WeeklyRoutine {
    id: number;
    academic_term: number;
    academic_term_name?: string;
    name: string;
    is_published: boolean;
    slots_count?: number;
    created_at: string;
    updated_at: string;
    slots?: RoutineSlot[];
}

export interface WeeklyRoutineParams {
    ordering?: string;
    page?: number;
    page_size?: number;
}

export interface RoutineSlotParams {
    weekly_routine?: number;
    course_offering?: number;
    weekday?: number;
    page?: number;
    page_size?: number;
    ordering?: string;
}

export interface GenerateSessionsPayload {
    start_date?: string;
    end_date?: string;
    slot_ids?: number[];
    course_offering_ids?: number[];
    weekdays?: number[];
    overwrite?: boolean;
}

export interface GenerateSessionsResult {
    created_count: number;
    updated_count: number;
    skipped_count: number;
    created: ClassSession[];
}

export async function listWeeklyRoutines(params?: WeeklyRoutineParams) {
    const res = await apiClient.get<PaginatedResponse<WeeklyRoutine>>("/academics/weekly-routines/", { params });
    return res?.data;
}

export async function getWeeklyRoutine(id: number) {
    const res = await apiClient.get<WeeklyRoutine>(`/academics/weekly-routines/${id}/`);
    return res?.data;
}

export async function createWeeklyRoutine(payload: { academic_term: number; name: string; is_published?: boolean }) {
    const res = await apiClient.post<WeeklyRoutine>("/academics/weekly-routines/", payload);
    return res?.data;
}

export async function updateWeeklyRoutine(id: number, payload: Partial<{ name: string; is_published: boolean; academic_term: number }>) {
    const res = await apiClient.patch<WeeklyRoutine>(`/academics/weekly-routines/${id}/`, payload);
    return res?.data;
}

export async function deleteWeeklyRoutine(id: number) {
    const res = await apiClient.delete(`/academics/weekly-routines/${id}/`);
    return res?.data;
}

export async function generateSessionsForRoutine(id: number, payload?: GenerateSessionsPayload) {
    const res = await apiClient.post<GenerateSessionsResult>(`/academics/weekly-routines/${id}/generate-sessions/`, payload || {});
    return res?.data;
}

// ─── Routine Slot ───────────────────────────────────────────────────────────

export async function listRoutineSlots(params?: RoutineSlotParams) {
    const res = await apiClient.get<PaginatedResponse<RoutineSlot>>("/academics/routine-slots/", { params });
    return res?.data;
}

export async function getRoutineSlot(id: number) {
    const res = await apiClient.get<RoutineSlot>(`/academics/routine-slots/${id}/`);
    return res?.data;
}

export async function createRoutineSlot(payload: Partial<RoutineSlot>) {
    const res = await apiClient.post<RoutineSlot>("/academics/routine-slots/", payload);
    return res?.data;
}

export async function updateRoutineSlot(id: number, payload: Partial<RoutineSlot>) {
    const res = await apiClient.patch<RoutineSlot>(`/academics/routine-slots/${id}/`, payload);
    return res?.data;
}

export async function deleteRoutineSlot(id: number) {
    const res = await apiClient.delete(`/academics/routine-slots/${id}/`);
    return res?.data;
}

// ─── Class Sessions (unchanged, + routine_slot field) ──────────────────────

export interface ClassSession {
    id: number;
    course_offering: number;
    course_offering_details?: CourseOffering;
    routine_slot?: number | null;
    session_date: string; // YYYY-MM-DD
    start_time: string;
    end_time: string;
    topic: string;
    class_type: ClassType;
    location?: string;
    recording_url?: string;
    notes?: string;
    status: SessionStatus;
    created_at: string;
    updated_at: string;
}

export interface SessionParams {
    page?: number;
    page_size?: number;
    course_offering?: number;
    session_date_after?: string;
    session_date_before?: string;
    status?: string;
    class_type?: ClassType;
    topic?: string;
    ordering?: string;
}

export async function listClassSessions(params?: SessionParams) {
    const res = await apiClient.get<PaginatedResponse<ClassSession>>("/academics/class-sessions/", { params });
    return res?.data;
}

export async function getClassSession(id: number) {
    const res = await apiClient.get<ClassSession>(`/academics/class-sessions/${id}/`);
    return res?.data;
}

export async function createClassSession(payload: Partial<ClassSession>) {
    const res = await apiClient.post<ClassSession>("/academics/class-sessions/", payload);
    return res?.data;
}

export async function updateClassSession(id: number, payload: Partial<ClassSession>) {
    const res = await apiClient.put<ClassSession>(`/academics/class-sessions/${id}/`, payload);
    return res?.data;
}

export async function partialUpdateClassSession(id: number, payload: Partial<ClassSession>) {
    const res = await apiClient.patch<ClassSession>(`/academics/class-sessions/${id}/`, payload);
    return res?.data;
}

export async function deleteClassSession(id: number) {
    const res = await apiClient.delete(`/academics/class-sessions/${id}/`);
    return res?.data;
}
