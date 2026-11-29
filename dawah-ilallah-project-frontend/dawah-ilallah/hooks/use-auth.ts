"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { apiClient } from "@/lib/api-client";
import { usePathname } from "next/navigation";

let authCheckPromise: Promise<void> | null = null;
export enum UserRole {
  ADMIN = "admin",
  VIEWER = "viewer",
}
export function useAuth(redirectToLogin: boolean = true) {
  const {
    user,
    isAuthenticated,
    loading,
    hasCheckedAuth,
    setUser,
    setAuthenticated,
    setLoading,
    setHasCheckedAuth,
  } = useAuthStore();
  const pathname = usePathname();

  useEffect(() => {
    // Check authentication status on mount - only once globally
    const checkAuth = async () => {
      // If there's already a check in progress, wait for it
      if (authCheckPromise) {
        await authCheckPromise;
        return;
      }

      // If already checked, don't check again
      if (hasCheckedAuth) {
        return;
      }

      authCheckPromise = (async () => {
        try {
          setLoading(true);
          // Use axios to call backend directly - this will trigger the interceptor
          // If we get 401, the interceptor will automatically try to refresh the token
          // The interceptor won't redirect if we're already on /login page
          const response = await apiClient.get("/accounts/users/me/");

          // If we get here, the request succeeded (either initially or after refresh)
          // The backend typically returns the user object directly
          const userData = response.data;

          if (userData) {
            // `/users/me/` already carries `role_codes`, `permission_codes`
            // and `is_super_admin` - no need to page through every role and
            // permission (which students aren't allowed to list anyway).
            setUser({
              ...userData,
              role_codes: userData.role_codes ?? [],
              permission_codes: userData.permission_codes ?? [],
              is_super_admin: Boolean(userData.is_super_admin),
            });
            setAuthenticated(true);
            // Frontend-only auth flag cookie for middleware route gating (non-sensitive).
            if (typeof document !== "undefined") {
              document.cookie = "dawah_auth=1; Path=/; SameSite=Lax";
            }
          } else {
            setAuthenticated(false);
            setUser(null);
          }
        } catch (error: any) {
          // If error is 401, handle gracefully
          // The interceptor already tried to refresh and will redirect if not on login page
          if (error.response?.status === 401) {
            // Just update local state - don't redirect here
            // Interceptor handles redirect (and won't redirect if on /login)
            setAuthenticated(false);
            setUser(null);
          } else {
            // Other errors (network, etc.)
            console.error("Failed to check auth status:", error);
            setAuthenticated(false);
            setUser(null);
          }
        } finally {
          setLoading(false);
          setHasCheckedAuth(true);
          authCheckPromise = null;
        }
      })();

      await authCheckPromise;
    };

    // Always check auth on mount if not already checked
    // This includes login page - we need to check if user is already authenticated
    // The interceptor won't redirect if already on /login
    if (!hasCheckedAuth) {
      checkAuth();
    }
  }, [
    hasCheckedAuth,
    pathname,
    setLoading,
    setUser,
    setAuthenticated,
    setHasCheckedAuth,
  ]);

  return {
    user,
    isAuthenticated,
    loading,
    hasCheckedAuth,
    setUser,
    setAuthenticated,
    logout: useAuthStore.getState().logout,
  };
}
