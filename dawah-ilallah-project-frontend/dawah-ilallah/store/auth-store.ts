import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";

export type User = {
  id: number;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  profile_photo?: string | null;
  institution?: number | null;
  /** Role primary keys (used by the user-management forms). */
  roles: number[];
  /** Stable role identifiers from the API, e.g. "super_admin", "student". */
  role_codes?: string[];
  /** Effective permission codes from the API, e.g. "USER_MANAGEMENT". */
  permission_codes?: string[];
  is_super_admin?: boolean;
  is_staff?: boolean;
  is_nirf_staff?: boolean;
  nirf_staff_id?: string | null;
  has_local_password?: boolean;
  is_active: boolean;
};

interface AuthStore {
  user: User | null;
  isAuthenticated: boolean;
  hasCheckedAuth: boolean;
  loading: boolean;

  setUser: (user: User | null) => void;
  setAuthenticated: (authenticated: boolean) => void;
  setLoading: (loading: boolean) => void;
  setHasCheckedAuth: (checked: boolean) => void;

  hasPermission: (permission: string) => boolean;
  hasRole: (roleCode: string) => boolean;

  logout: () => void;
}

/**
 * NOTE: Tokens are NOT stored/persisted in Zustand.
 * Keep tokens in `localStorage` only.
 */
export const useAuthStore = create<AuthStore>()(
  immer((set, get) => ({
    user: null,
    isAuthenticated: false,
    hasCheckedAuth: false,
    loading: false,

    setUser: (user) =>
      set((state) => {
        state.user = user;
        state.isAuthenticated = Boolean(user);
      }),

    setAuthenticated: (authenticated) =>
      set((state) => {
        state.isAuthenticated = authenticated;
      }),

    setLoading: (loading) =>
      set((state) => {
        state.loading = loading;
      }),

    setHasCheckedAuth: (checked) =>
      set((state) => {
        state.hasCheckedAuth = checked;
      }),

    hasPermission: (permission) => {
      const user = get().user;
      if (!user) return false;
      // Mirrors the backend exactly: `/users/me/` returns the effective
      // permission codes (all of them for super admins). This is UX gating
      // only - the API enforces RBAC on every request.
      if (user.is_super_admin) return true;
      return user.permission_codes?.includes(permission) ?? false;
    },

    hasRole: (roleCode) => {
      const user = get().user;
      return user?.role_codes?.includes(roleCode) ?? false;
    },

    logout: () => {
      // Clear frontend-only auth flag cookie (non-sensitive).
      if (typeof document !== "undefined") {
        document.cookie = "dawah_auth=; Path=/; Max-Age=0; SameSite=Lax";
      }

      set((state) => {
        state.user = null;
        state.isAuthenticated = false;
      });
    },
  }))
);
