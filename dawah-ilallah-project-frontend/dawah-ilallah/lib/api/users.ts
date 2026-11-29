import { apiClient } from "@/lib/api-client";

export type User = {
  id: number;
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  address?: string | null;
  profile_photo?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  roles?: Array<string | number>;
  /** Stable role identifiers (only returned to user managers / self). */
  role_codes?: string[];
  permission_codes?: string[];
  is_super_admin?: boolean;
  is_nirf_staff?: boolean;
  nirf_staff_id?: string | null;
  has_local_password?: boolean;
  institution?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type BackendUser = User;

export type PaginatedResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export async function listUsers(params: {
  page?: number;
  page_size?: number;
  ordering?: string;
  role?: string;
  search?: string;
  institution?: number;
  is_active?: boolean;
}) {
  const res = await apiClient.get<PaginatedResponse<User>>("/accounts/users/", { params });
  const data = res.data 
  return data
}

export async function createUser(
  payload: Partial<BackendUser> & {
    username: string;
    full_name: string;
    password: string;
  }
) {
  const res = await apiClient.post<BackendUser>("/accounts/users/", payload);
  return res.data;
}

export async function updateUser(id: number, payload: Partial<BackendUser>) {
  const res = await apiClient.patch<BackendUser>(
    `/accounts/users/${id}/`,
    payload
  );
  return res.data;
}

/** Self-service profile edit (personal fields only) for the logged-in user. */
export async function updateMe(payload: Partial<BackendUser>) {
  const res = await apiClient.patch<BackendUser>("/accounts/users/me/", payload);
  return res.data;
}

export async function deleteUser(id: number) {
  await apiClient.delete(`/accounts/users/${id}/`);
}

export async function changePassword(old_password: string, new_password: string) {
  const res = await apiClient.post<{ detail: string }>(
    "/accounts/users/change-password/",
    { old_password, new_password }
  );
  return res.data;
}

export async function bulkDeleteUsers(ids: number[]) {
  const res = await apiClient.post<{ deleted?: number; detail?: string }>(
    "/accounts/users/bulk_delete/",
    { ids }
  );
  return res.data;
}

/**
 * Emails a password-reset link to every active account using this address.
 * Uses the public forgot-password flow, so the response is always generic.
 */
export async function sendPasswordResetLink(email: string) {
  const res = await apiClient.post<{ detail?: string }>("/accounts/auth/forgot-password/", { email });
  return res.data;
}
