import { apiClient } from "@/lib/api-client";

export type BackendRole = {
  id: number;
  name: string;
  /** Stable identifier (read-only), e.g. "super_admin", "student". */
  code?: string | null;
  description: string | null;
  permissions: number[];
  created_at: string;
  updated_at: string;
};

export type Permission = {
  id: number;
  code: string;
  module: string ;
  description: string;
  created_at: string;
  updated_at: string;
};

export type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export async function listRoles(params: {
  page?: number;
  page_size?: number;
  ordering?: string;
  search?: string;
}) {
  const res = await apiClient.get<PaginatedResponse<BackendRole>>("/accounts/roles/", { params });
  const data = res.data;
  return data;
}


export async function listPermissions(params: {
  page?: number;
  page_size?: number;
  search?: string;
  module?: string;
}) {
  const res = await apiClient.get<PaginatedResponse<Permission>>("/accounts/permissions/", { params });
  const data = res.data;
  return data;
}

export async function createRole(
  payload: {
    name: string;
    description?: string | null;
    permissions?: number[];
  }
) {
  const res = await apiClient.post<BackendRole>("/accounts/roles/", payload);
  return res.data;
}

export async function updateRole(id: number, payload: Partial<BackendRole>) {
  const res = await apiClient.patch<BackendRole>(
    `/accounts/roles/${id}/`,
    payload
  );
  return res.data;
}

export async function deleteRole(id: number) {
  await apiClient.delete(`/accounts/roles/${id}/`);
}

export async function bulkDeleteRoles(ids: number[]) {
  await apiClient.post("/accounts/roles/bulk_delete/", { ids });
}



/** Every page of a paginated list endpoint, concatenated (bounded). */
async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PaginatedResponse<T>>,
  maxPages = 20
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const data = await fetchPage(page);
    out.push(...(data.results ?? []));
    if (!data.next) break;
  }
  return out;
}

/** All roles visible to the caller (for pickers and filters). */
export function listAllRoles() {
  return fetchAllPages((page) => listRoles({ page, page_size: 200, ordering: "name" }));
}

/** The full permission catalogue (for the role permission matrix). */
export function listAllPermissions() {
  return fetchAllPages((page) => listPermissions({ page, page_size: 200 }));
}
