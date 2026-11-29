import { Permission } from "@/lib/api/roles";
import { create } from "zustand";

export interface Role {
  id: number;
  name: string;
  description: string | null;
  permissions: number[];
  created_at: string;
  updated_at: string;
}

interface RoleStore {
  roles: Role[];
  permissions:Permission[];
  totalCount: number;
  isLoading: boolean;
  error: string | null;

  searchQuery: string;
  sortField: keyof Role;
  sortOrder: "asc" | "desc";
  currentPage: number;
  rowsPerPage: number;
  selectedRows: Set<number>;

  setRoles: (roles: Role[]) => void;
  setPerms: (permissions: Permission[]) => void;
  setTotalCount: (count: number) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;

  setSearchQuery: (query: string) => void;
  setSortField: (field: keyof Role) => void;
  setSortOrder: (order: "asc" | "desc") => void;
  setCurrentPage: (page: number) => void;
  setRowsPerPage: (rows: number) => void;
  toggleRowSelection: (id: number) => void;
  toggleAllRows: (ids: number[]) => void;
  clearSelection: () => void;

  upsertRole: (role: Role) => void;
  deleteRole: (id: number) => void;
  bulkDeleteRoles: (ids: number[]) => void;
}

export const useRoleStore = create<RoleStore>((set) => ({
  roles: [],
  totalCount: 0,
  isLoading: false,
  error: null,
  permissions:[],
  searchQuery: "",
  sortField: "created_at",
  sortOrder: "desc",
  currentPage: 1,
  rowsPerPage: 10,
  selectedRows: new Set(),

  setRoles: (roles) => set({ roles }),
  setPerms: (permissions) => set({ permissions }),
  setTotalCount: (totalCount) => set({ totalCount }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  setSearchQuery: (query) => set({ searchQuery: query, currentPage: 1 }),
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

  upsertRole: (role) =>
    set((state) => {
      const idx = state.roles.findIndex((r) => r.id === role.id);
      if (idx === -1) {
        return { 
          roles: [role, ...state.roles],
          totalCount: state.totalCount + 1,
        };
      }
      const next = [...state.roles];
      next[idx] = role;
      return { roles: next };
    }),

  deleteRole: (id) =>
    set((state) => ({
      roles: state.roles.filter((r) => r.id !== id),
      selectedRows: new Set([...state.selectedRows].filter((rowId) => rowId !== id)),
      totalCount: Math.max(0, state.totalCount - 1),
    })),

  bulkDeleteRoles: (ids) =>
    set((state) => ({
      roles: state.roles.filter((r) => !ids.includes(r.id)),
      selectedRows: new Set(),
      totalCount: Math.max(0, state.totalCount - ids.length),
    })),
}));


