import { create } from "zustand";
import { listUsers, User as BackendUser } from "@/lib/api/users";

export type UserRole = 'admin' | 'CC' | 'educator' | 'student' | 'guest';
export type UserStatus = 'Active' | 'Inactive' | 'Suspended' | 'Pending';

export interface User {
  id: number;
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  profile_photo?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  roles?: Array<string | number>;
  institution?: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface UserStore {
  users: User[];
  totalCount: number;
  isLoading: boolean;
  error: string | null;

  userOptions: User[];
  isUserOptionsLoading: boolean;

  searchQuery: string;
  roleFilter: string;
  statusFilter: string;
  sortField: keyof User;
  sortOrder: "asc" | "desc";
  currentPage: number;
  rowsPerPage: number;
  selectedRows: Set<number>;

  setUsers: (users: User[]) => void;
  setTotalCount: (count: number) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  setSearchQuery: (query: string) => void;
  setRoleFilter: (role: string) => void;
  setStatusFilter: (status: string) => void;
  setSortField: (field: keyof User) => void;
  setSortOrder: (order: "asc" | "desc") => void;
  setCurrentPage: (page: number) => void;
  setRowsPerPage: (rows: number) => void;
  toggleRowSelection: (id: number) => void;
  toggleAllRows: (ids: number[]) => void;
  clearSelection: () => void;

  fetchUsers: () => Promise<void>;
  fetchUserOptions: (role?: string) => Promise<void>;
  upsertUser: (user: User) => void;
  deleteUser: (id: number) => void;
  bulkDeleteUsers: (ids: number[]) => void;
}

export const useUserStore = create<UserStore>((set, get) => ({
  users: [],
  totalCount: 0,
  isLoading: false,
  error: null,

  userOptions: [],
  isUserOptionsLoading: false,

  searchQuery: "",
  roleFilter: "all",
  statusFilter: "all",
  sortField: "created_at",
  sortOrder: "desc",
  currentPage: 1,
  rowsPerPage: 10,
  selectedRows: new Set(),

  setUsers: (users) => set({ users }),
  setTotalCount: (totalCount) => set({ totalCount }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
  setRoleFilter: (role) => set({ roleFilter: role, currentPage: 1 }),
  setStatusFilter: (status) => set({ statusFilter: status, currentPage: 1 }),
  setSortField: (field) => set({ sortField: field }),
  setSortOrder: (order) => set({ sortOrder: order }),
  setCurrentPage: (page) => set({ currentPage: page }),
  setRowsPerPage: (rows) => set({ rowsPerPage: rows, currentPage: 1 }),

  toggleRowSelection: (id) =>
    set((state) => {
      const newSet = new Set(state.selectedRows);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return { selectedRows: newSet };
    }),

  toggleAllRows: (ids) =>
    set((state) => {
      if (state.selectedRows.size === ids.length) return { selectedRows: new Set() };
      return { selectedRows: new Set(ids) };
    }),

  clearSelection: () => set({ selectedRows: new Set() }),

  fetchUsers: async () => {
    const { searchQuery, roleFilter, statusFilter, sortField, sortOrder, currentPage, rowsPerPage } = get();
    set({ isLoading: true, error: null });
    try {
      const orderingPrefix = sortOrder === "desc" ? "-" : "";
      const ordering = `${orderingPrefix}${String(sortField)}`;

      const params: any = {
        page: currentPage,
        page_size: rowsPerPage,
        ordering,
        search: searchQuery || undefined,
      };

      if (roleFilter !== "all") params.role = roleFilter;
      if (statusFilter !== "all") params.is_active = statusFilter === "active";

      const data = await listUsers(params);

      // Handle response mapping safely
      const results = (data as any)?.data || (data as any)?.results || [];
      const count = (data as any)?.count || 0;

      set({ users: results as User[], totalCount: count });
    } catch (e: any) {
      set({ error: e?.message || "Failed to fetch users" });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchUserOptions: async (role?: string) => {
    set({ isUserOptionsLoading: true, error: null });
    try {
      const params: any = { page_size: 1000 };
      if (role) {
        params.role = role;
      }
      const data = await listUsers(params);
      const users = (data as any)?.data || (data as any)?.results || [];
      set({ userOptions: users as User[] });
    } catch (e: any) {
      // Silently fail for options to not disrupt UI
      console.error("Failed to fetch user options", e);
    } finally {
      set({ isUserOptionsLoading: false });
    }
  },

  upsertUser: (user) =>
    set((state) => {
      const idx = state.users.findIndex((u) => u.id === user.id);
      if (idx === -1) return { users: [user, ...state.users] };
      const next = [...state.users];
      next[idx] = user;
      return { users: next };
    }),

  deleteUser: (id) =>
    set((state) => ({
      users: state.users.filter((u) => u.id !== id),
      selectedRows: new Set([...state.selectedRows].filter((rowId) => rowId !== id)),
      totalCount: Math.max(0, state.totalCount - 1),
    })),

  bulkDeleteUsers: (ids) =>
    set((state) => ({
      users: state.users.filter((u) => !ids.includes(u.id)),
      selectedRows: new Set(),
      totalCount: Math.max(0, state.totalCount - ids.length),
    })),
}));