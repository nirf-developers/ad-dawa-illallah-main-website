import { apiClient } from "@/lib/api-client";
import { PaginatedResponse } from "./academic-terms";

export type InstitutionType = "main" | "branch" | "affiliate";

export type Institution = {
    id: number;
    name: string;
    code: string;
    type: InstitutionType;
    address?: string;
    phone?: string;
    email?: string;
    website_url?: string;
    parent_institution?: number | null;
    parent_institution_name?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
};

export type Department = {
    id: number;
    institution: number;
    institution_name: string;
    name: string;
    code: string;
    description?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
};

export interface InstitutionParams {
    page?: number;
    page_size?: number;
    search?: string;
    ordering?: string;
    type?: InstitutionType;
    is_active?: boolean;
}

export interface DepartmentParams {
    page?: number;
    page_size?: number;
    search?: string;
    ordering?: string;
    institution?: number;
    is_active?: boolean;
}

// Institution Endpoints
export async function listInstitutions(params?: InstitutionParams) {
    const res = await apiClient.get<PaginatedResponse<Institution>>("/institutions/institutions/", { params });
    return res.data;
}

export async function getInstitution(id: number) {
    const res = await apiClient.get<Institution>(`/institutions/institutions/${id}/`);
    return res.data;
}

export async function createInstitution(payload: Omit<Institution, "id" | "created_at" | "updated_at" | "parent_institution_name">) {
    const res = await apiClient.post<Institution>("/institutions/institutions/", payload);
    return res.data;
}

export async function updateInstitution(id: number, payload: Omit<Institution, "id" | "created_at" | "updated_at" | "parent_institution_name">) {
    const res = await apiClient.put<Institution>(`/institutions/institutions/${id}/`, payload);
    return res.data;
}

export async function partialUpdateInstitution(id: number, payload: Partial<Omit<Institution, "id" | "created_at" | "updated_at" | "parent_institution_name">>) {
    const res = await apiClient.patch<Institution>(`/institutions/institutions/${id}/`, payload);
    return res.data;
}

export async function deleteInstitution(id: number) {
    const res = await apiClient.delete(`/institutions/institutions/${id}/`);
    return res.data;
}

// Department Endpoints
export async function listDepartments(params?: DepartmentParams) {
    const res = await apiClient.get<PaginatedResponse<Department>>("/institutions/departments/", { params });
    return res.data;
}

export async function getDepartment(id: number) {
    const res = await apiClient.get<Department>(`/institutions/departments/${id}/`);
    return res.data;
}

export async function createDepartment(payload: Omit<Department, "id" | "created_at" | "updated_at" | "institution_name">) {
    const res = await apiClient.post<Department>("/institutions/departments/", payload);
    return res.data;
}

export async function updateDepartment(id: number, payload: Omit<Department, "id" | "created_at" | "updated_at" | "institution_name">) {
    const res = await apiClient.put<Department>(`/institutions/departments/${id}/`, payload);
    return res.data;
}

export async function partialUpdateDepartment(id: number, payload: Partial<Omit<Department, "id" | "created_at" | "updated_at" | "institution_name">>) {
    const res = await apiClient.patch<Department>(`/institutions/departments/${id}/`, payload);
    return res.data;
}

export async function deleteDepartment(id: number) {
    const res = await apiClient.delete(`/institutions/departments/${id}/`);
    return res.data;
}

/** Every institution visible to the caller (the endpoint has no server-side search). */
export async function listAllInstitutions(): Promise<Institution[]> {
    const out: Institution[] = [];
    for (let page = 1; page <= 20; page++) {
        const data = await listInstitutions({ page, page_size: 200 });
        out.push(...(data.results ?? []));
        if (!data.next) break;
    }
    return out;
}

/** Every department visible to the caller, optionally for one institution. */
export async function listAllDepartments(institution?: number): Promise<Department[]> {
    const out: Department[] = [];
    for (let page = 1; page <= 20; page++) {
        const data = await listDepartments({ page, page_size: 200, institution });
        out.push(...(data.results ?? []));
        if (!data.next) break;
    }
    // The endpoint ignores unknown filters, so narrow client-side as well.
    return institution ? out.filter((d) => d.institution === institution) : out;
}
