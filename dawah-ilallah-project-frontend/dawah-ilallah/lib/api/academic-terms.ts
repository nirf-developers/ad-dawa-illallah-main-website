import { apiClient } from "@/lib/api-client";

export type AcademicTerm = {
  id: number;
  institution: number;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
};

export type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export interface AcademicTermParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  is_current?: boolean;
}

export async function listAcademicTerms(params?: AcademicTermParams) {
  const res = await apiClient.get<PaginatedResponse<AcademicTerm>>("/academics/academic-terms/", { params });
  return res.data;
}

export async function getAcademicTerm(id: number) {
  const res = await apiClient.get<AcademicTerm>(`/academics/academic-terms/${id}/`);
  return res.data;
}

export async function createAcademicTerm(payload: Omit<AcademicTerm, "id" | "created_at" | "updated_at">) {
  const res = await apiClient.post<AcademicTerm>("/academics/academic-terms/", payload);
  return res.data;
}

export async function updateAcademicTerm(id: number, payload: Omit<AcademicTerm, "id" | "created_at" | "updated_at">) {
  const res = await apiClient.put<AcademicTerm>(`/academics/academic-terms/${id}/`, payload);
  return res.data;
}

export async function partialUpdateAcademicTerm(id: number, payload: Partial<Omit<AcademicTerm, "id" | "created_at" | "updated_at">>) {
  const res = await apiClient.patch<AcademicTerm>(`/academics/academic-terms/${id}/`, payload);
  return res.data;
}

export async function deleteAcademicTerm(id: number) {
  const res = await apiClient.delete(`/academics/academic-terms/${id}/`);
  return res.data;
}
