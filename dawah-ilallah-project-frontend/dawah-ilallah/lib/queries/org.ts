"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { listUsers } from "@/lib/api/users";
import { listAllPermissions, listAllRoles } from "@/lib/api/roles";
import { getInstitution, listAllDepartments, listAllInstitutions } from "@/lib/api/institutions";

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

export type Page<T> = {
  results: T[];
  count: number;
  total_pages?: number;
  next?: string | null;
};

function asPage<T>(data: unknown): Page<T> {
  if (Array.isArray(data)) return { results: data as T[], count: data.length };
  const d = (data ?? {}) as Partial<Page<T>>;
  return { results: d.results ?? [], count: d.count ?? d.results?.length ?? 0, total_pages: d.total_pages, next: d.next };
}

/** Fetches every page of a list endpoint (bounded) - for small admin collections. */
async function fetchAll<T>(url: string, params: Record<string, unknown> = {}, maxPages = 25): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await apiClient.get(url, { params: { ...params, page, page_size: 200 } });
    const data = asPage<T>(res.data);
    out.push(...data.results);
    if (Array.isArray(res.data) || !data.next) break;
  }
  return out;
}

/** Drop empty / "all" values so they are not sent as filters. */
function clean(params: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all")
  );
}

export const orgKeys = {
  users: (params: object) => ["org", "users", params] as const,
  usersAll: ["org", "users"] as const,
  roles: ["org", "roles"] as const,
  permissions: ["org", "permissions"] as const,
  institutions: ["org", "institutions"] as const,
  institution: (id: number) => ["org", "institutions", id] as const,
  departments: (institution?: number) => ["org", "departments", institution ?? "all"] as const,
  departmentsAll: ["org", "departments"] as const,
  fundAccounts: ["org", "funds", "accounts"] as const,
  fundSummary: (id: number) => ["org", "funds", "summary", id] as const,
  transactions: (params: object) => ["org", "funds", "transactions", params] as const,
  transactionsAll: ["org", "funds"] as const,
  transaction: (id: number) => ["org", "funds", "transaction", id] as const,
  content: (resource: ContentResource) => ["org", "content", resource] as const,
  formCounts: ["org", "forms", "counts"] as const,
  formResponses: (form: string) => ["org", "forms", form] as const,
};

/* -------------------------------------------------------------------------- */
/* Users, roles, permissions, institutions                                    */
/* -------------------------------------------------------------------------- */

export type UserListParams = {
  page: number;
  page_size: number;
  search?: string;
  role?: string;
  status?: "all" | "active" | "inactive";
  ordering?: string;
};

export function useUsersList(params: UserListParams) {
  return useQuery({
    queryKey: orgKeys.users(params),
    placeholderData: keepPreviousData,
    queryFn: () =>
      listUsers({
        page: params.page,
        page_size: params.page_size,
        ordering: params.ordering,
        search: params.search || undefined,
        role: params.role && params.role !== "all" ? params.role : undefined,
        is_active: params.status === "active" ? true : params.status === "inactive" ? false : undefined,
      }),
  });
}

export function useAllRoles(enabled = true) {
  return useQuery({ queryKey: orgKeys.roles, queryFn: listAllRoles, enabled, staleTime: 60_000 });
}

export function useAllPermissions(enabled = true) {
  return useQuery({ queryKey: orgKeys.permissions, queryFn: listAllPermissions, enabled, staleTime: 5 * 60_000 });
}

export function useAllInstitutions(enabled = true) {
  return useQuery({ queryKey: orgKeys.institutions, queryFn: listAllInstitutions, enabled, staleTime: 60_000 });
}

export function useInstitution(id: number) {
  return useQuery({ queryKey: orgKeys.institution(id), queryFn: () => getInstitution(id), enabled: Number.isFinite(id) });
}

export function useAllDepartments(institution?: number, enabled = true) {
  return useQuery({
    queryKey: orgKeys.departments(institution),
    queryFn: () => listAllDepartments(institution),
    enabled,
  });
}

/* -------------------------------------------------------------------------- */
/* Funds                                                                      */
/* -------------------------------------------------------------------------- */

export type TransactionType = "deposit" | "credit";
export type TransactionStatus = "pending" | "approved" | "rejected" | "cancelled";
export type TransactionCategory = "donation" | "charity" | "salary" | "expense" | "income" | "other";

export const DEPOSIT_CATEGORIES: TransactionCategory[] = ["donation", "income", "other"];
export const CREDIT_CATEGORIES: TransactionCategory[] = ["charity", "salary", "expense", "other"];

export type FundAccount = {
  id: number;
  name: string;
  code: string;
  description?: string | null;
  is_active: boolean;
  current_balance: string;
  created_at: string;
};

export type FundSummary = {
  account_id: number;
  current_balance: string;
  total_deposits: string;
  total_credits: string;
  pending_deposits: string;
  pending_credits: string;
  total_transactions: number;
  pending_transactions: number;
};

export type Transaction = {
  id: number;
  account: number;
  account_name: string;
  account_code: string;
  transaction_type: TransactionType;
  category: TransactionCategory;
  amount: string;
  status: TransactionStatus;
  created_by_name: string | null;
  created_at: string;
  // Detail-only fields
  description?: string | null;
  created_by?: number | null;
  approved_by_name?: string | null;
  rejection_reason?: string | null;
  approved_at?: string | null;
  updated_at?: string;
};

export type TransactionParams = {
  page: number;
  page_size: number;
  search?: string;
  account?: string;
  status?: string;
  transaction_type?: string;
  category?: string;
  created_after?: string;
  created_before?: string;
  ordering?: string;
};

export const fundsApi = {
  accounts: () => fetchAll<FundAccount>("/funds/accounts/", { ordering: "name" }),
  summary: async (id: number) => (await apiClient.get<FundSummary>(`/funds/accounts/${id}/summary/`)).data,
  createAccount: async (payload: { name: string; code: string; description?: string; is_active: boolean }) =>
    (await apiClient.post<FundAccount>("/funds/accounts/", payload)).data,
  updateAccount: async (id: number, payload: Partial<{ name: string; code: string; description: string; is_active: boolean }>) =>
    (await apiClient.patch<FundAccount>(`/funds/accounts/${id}/`, payload)).data,
  transactions: async (params: TransactionParams) =>
    asPage<Transaction>((await apiClient.get("/funds/transactions/", { params: clean(params) })).data),
  transaction: async (id: number) => (await apiClient.get<Transaction>(`/funds/transactions/${id}/`)).data,
  createTransaction: async (payload: {
    account: number;
    transaction_type: TransactionType;
    category: TransactionCategory;
    amount: number;
    description: string;
  }) => (await apiClient.post<Transaction>("/funds/transactions/", payload)).data,
  approve: async (id: number) =>
    (await apiClient.post<Transaction>(`/funds/transactions/${id}/approve/`, { action: "approve" })).data,
  reject: async (id: number, rejection_reason: string) =>
    (await apiClient.post<Transaction>(`/funds/transactions/${id}/approve/`, { action: "reject", rejection_reason })).data,
  cancel: async (id: number) => (await apiClient.post<Transaction>(`/funds/transactions/${id}/cancel/`)).data,
};

export function useFundAccounts() {
  return useQuery({ queryKey: orgKeys.fundAccounts, queryFn: fundsApi.accounts });
}

export function useFundSummary(id: number | null) {
  return useQuery({
    queryKey: orgKeys.fundSummary(id ?? 0),
    queryFn: () => fundsApi.summary(id as number),
    enabled: id !== null,
  });
}

export function useTransactions(params: TransactionParams) {
  return useQuery({
    queryKey: orgKeys.transactions(params),
    queryFn: () => fundsApi.transactions(params),
    placeholderData: keepPreviousData,
  });
}

export function useTransaction(id: number | null) {
  return useQuery({
    queryKey: orgKeys.transaction(id ?? 0),
    queryFn: () => fundsApi.transaction(id as number),
    enabled: id !== null,
  });
}

/** Invalidate everything that a fund mutation can change (balances + lists). */
export function useInvalidateFunds() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: orgKeys.transactionsAll });
}

/* -------------------------------------------------------------------------- */
/* Public-site content: news, activities, branches                            */
/* -------------------------------------------------------------------------- */

export type ContentResource = "news" | "activities" | "branches";

export type NewsItem = {
  id: number;
  title: string;
  content: string | null;
  cover_pic: string | null;
  category: string;
  date: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type ActivityItem = Omit<NewsItem, "category">;

export type BranchItem = {
  id: number;
  name: string;
  code: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  cover_pic: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type ContentMap = { news: NewsItem; activities: ActivityItem; branches: BranchItem };

export const contentApi = {
  list: <R extends ContentResource>(resource: R) => fetchAll<ContentMap[R]>(`/${resource}/`),
  create: async <R extends ContentResource>(resource: R, payload: Partial<ContentMap[R]>) =>
    (await apiClient.post<ContentMap[R]>(`/${resource}/`, payload)).data,
  update: async <R extends ContentResource>(resource: R, id: number, payload: Partial<ContentMap[R]>) =>
    (await apiClient.put<ContentMap[R]>(`/${resource}/${id}/`, payload)).data,
  patch: async <R extends ContentResource>(resource: R, id: number, payload: Partial<ContentMap[R]>) =>
    (await apiClient.patch<ContentMap[R]>(`/${resource}/${id}/`, payload)).data,
  remove: async (resource: ContentResource, id: number) => {
    await apiClient.delete(`/${resource}/${id}/`);
  },
};

export function useContentList<R extends ContentResource>(resource: R) {
  return useQuery({ queryKey: orgKeys.content(resource), queryFn: () => contentApi.list(resource) });
}

/** Save / delete / toggle helpers for one content resource, each refreshing the list. */
export function useContentMutations<R extends ContentResource>(resource: R) {
  const qc = useQueryClient();
  const onSuccess = () => qc.invalidateQueries({ queryKey: orgKeys.content(resource) });
  return {
    save: useMutation({
      mutationFn: ({ id, payload }: { id?: number; payload: Partial<ContentMap[R]> }) =>
        id ? contentApi.update(resource, id, payload) : contentApi.create(resource, payload),
      onSuccess,
    }),
    patch: useMutation({
      mutationFn: ({ id, payload }: { id: number; payload: Partial<ContentMap[R]> }) =>
        contentApi.patch(resource, id, payload),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: (id: number) => contentApi.remove(resource, id), onSuccess }),
  };
}

/* -------------------------------------------------------------------------- */
/* Public form responses                                                      */
/* -------------------------------------------------------------------------- */

export type FormResponse = Record<string, unknown> & { id: number; created_at?: string };

export async function countFormResponses(endpoints: string[]) {
  const entries = await Promise.all(
    endpoints.map(async (endpoint) => {
      try {
        const res = await apiClient.get(`/forms/${endpoint}/`, { params: { page_size: 1 } });
        return [endpoint, asPage(res.data).count] as const;
      } catch {
        return [endpoint, null] as const;
      }
    })
  );
  return Object.fromEntries(entries) as Record<string, number | null>;
}

export function useFormCounts(endpoints: string[]) {
  return useQuery({ queryKey: orgKeys.formCounts, queryFn: () => countFormResponses(endpoints) });
}

/** All responses of one form (the endpoints have no server-side search, so we filter locally). */
export function useFormResponses(endpoint: string | null) {
  return useQuery({
    queryKey: orgKeys.formResponses(endpoint ?? ""),
    queryFn: () => fetchAll<FormResponse>(`/forms/${endpoint}/`),
    enabled: Boolean(endpoint),
  });
}
