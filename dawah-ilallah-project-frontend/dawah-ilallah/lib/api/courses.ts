import { apiClient } from "@/lib/api-client";
import { PaginatedResponse } from "./academic-terms";

export type CourseLevel = "beginner" | "intermediate" | "advanced";

export type Course = {
  id: number;
  institution: number;
  code: string;
  title: string;
  description: string;
  level: string;
  category: string;
  credit_hours: number;
  default_duration_weeks: number;
  is_active: boolean;
  is_published: boolean;
  order: number;
  thumbnail_url?: string;
  syllabus?: string;
  outline?: string;
  roadmap?: string;
  payment_details?: string;
  class_routine_text?: string;
  instructors?: number[];
  instructors_details?: {
    id: number;
    username: string;
    full_name: string;
    email: string;
    profile_photo?: string;
  }[];
  created_at: string;
  updated_at: string;
};

export interface CourseParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  institution?: number;
  level?: string;
  category?: string;
  is_active?: boolean;
  is_published?: boolean;
}

export async function listCourses(params?: CourseParams) {
  const res = await apiClient.get<PaginatedResponse<Course>>("/academics/courses/", { params });
  return res?.data;
}

export async function getCourse(id: number) {
  const res = await apiClient.get<Course>(`/academics/courses/${id}/`);
  return res?.data;
}

export async function createCourse(payload: Omit<Course, "id" | "created_at" | "updated_at">) {
  const res = await apiClient.post<Course>("/academics/courses/", payload);
  return res?.data;
}

export async function updateCourse(id: number, payload: Omit<Course, "id" | "created_at" | "updated_at">) {
  const res = await apiClient.put<Course>(`/academics/courses/${id}/`, payload);
  return res?.data;
}

export async function partialUpdateCourse(id: number, payload: Partial<Omit<Course, "id" | "created_at" | "updated_at">>) {
  const res = await apiClient.patch<Course>(`/academics/courses/${id}/`, payload);
  return res?.data;
}

export async function deleteCourse(id: number) {
  const res = await apiClient.delete(`/academics/courses/${id}/`);
  return res?.data;
}
