import { apiClient } from "@/lib/api-client";

// Module Interfaces
export interface CourseModule {
    id: number;
    course: number;
    title: string;
    description?: string;
    order: number;
    contents: CourseContent[];
    contents_count: number;
    created_at: string;
    updated_at: string;
}

export interface CourseContent {
    id: number;
    module: number;
    title: string;
    content_type: "video" | "text" | "quiz" | "assignment" | "exam";
    content?: string; // Text body
    file_url?: string; // Video/File URL
    duration_minutes?: number;
    order: number;
    is_free: boolean;
    created_at: string;
    updated_at: string;
}

export interface ModuleParams {
    course?: number;
    ordering?: string;
}

export interface ContentParams {
    module?: number;
    ordering?: string;
}

// === MODULES API ===

export async function listModules(params?: ModuleParams) {
    const res = await apiClient.get<CourseModule[]>("/courses/modules/", { params });
    // API returns array directly for list
    return res?.data;
}

export async function getModule(id: number) {
    const res = await apiClient.get<CourseModule>(`/courses/modules/${id}/`);
    return res?.data;
}

export async function createModule(payload: Partial<CourseModule>) {
    const res = await apiClient.post<CourseModule>("/courses/modules/", payload);
    return res?.data;
}

export async function updateModule(id: number, payload: Partial<CourseModule>) {
    const res = await apiClient.patch<CourseModule>(`/courses/modules/${id}/`, payload);
    return res?.data;
}

export async function deleteModule(id: number) {
    const res = await apiClient.delete(`/courses/modules/${id}/`);
    return res?.data;
}

// === CONTENTS API ===

export async function listContents(params?: ContentParams) {
    const res = await apiClient.get<CourseContent[]>("/courses/contents/", { params });
    return res?.data;
}

export async function getModuleContents(moduleId: number) {
    // Paginated like every other list endpoint.
    const res = await apiClient.get<CourseContent[] | { results: CourseContent[] }>(
        `/courses/modules/${moduleId}/contents/`,
        { params: { page_size: 200 } }
    );
    const data = res?.data;
    return Array.isArray(data) ? data : data?.results ?? [];
}

export async function getContent(id: number) {
    const res = await apiClient.get<CourseContent>(`/courses/contents/${id}/`);
    return res?.data;
}

export async function createContent(payload: Partial<CourseContent>) {
    const res = await apiClient.post<CourseContent>("/courses/contents/", payload);
    return res?.data;
}

export async function updateContent(id: number, payload: Partial<CourseContent>) {
    const res = await apiClient.patch<CourseContent>(`/courses/contents/${id}/`, payload);
    return res?.data;
}

export async function deleteContent(id: number) {
    const res = await apiClient.delete(`/courses/contents/${id}/`);
    return res?.data;
}
