import axios, { type AxiosRequestConfig } from "axios";
import { useAuthStore } from "@/store/auth-store";
import { API_BASE_URL } from "@/lib/config";
import { routing } from "@/i18n/routing";
import { loginPathForPortal, rememberedLoginPortal, STAFF_LOGIN_PATH } from "@/lib/auth-portal";

/**
 * Shared Axios client for the backend API.
 *
 * This runs in the browser, so it must use the PUBLIC API URL
 * (NEXT_PUBLIC_API_URL), not an internal/container-only URL.
 */

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Single-flight refresh: when several requests fail with 401 at once (e.g. a
 * dashboard firing parallel fetches after the access token expired), they
 * all await the same `/auth/refresh/` call instead of each rotating the
 * refresh token - with rotation + blacklisting on the backend, concurrent
 * refreshes would otherwise invalidate each other and log the user out.
 */
let refreshPromise: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${API_BASE_URL}/accounts/auth/refresh/`,
        {},
        {
          headers: { "Content-Type": "application/json" },
          withCredentials: true,
        }
      )
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Refresh on 401 once, then retry the original request
apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error?.config as
      | (AxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (!originalRequest) return Promise.reject(error);

    const isLoginRequest = Boolean(
      originalRequest.url && originalRequest.url.includes("/accounts/auth/login/")
    );

    if (
      error?.response?.status === 401 &&
      !originalRequest._retry &&
      !isLoginRequest
    ) {
      originalRequest._retry = true;

      try {
        // Cookie-based auth: backend reads refresh/access cookies (HttpOnly).
        await refreshSession();

        return apiClient.request(originalRequest);
      } catch (refreshErr) {
        const store = useAuthStore.getState();
        store.logout();
        store.setHasCheckedAuth(true);

        // Refresh failed: the session is dead. Send the user back to login
        // instead of leaving them on a screen that looks authenticated but
        // can no longer talk to the API. Skip this if we're already there.
        if (typeof window !== "undefined") {
          const pathname = window.location.pathname;
          const seg = pathname.split("/")[1] ?? "";
          const locale = (routing.locales as readonly string[]).includes(seg)
            ? seg
            : routing.defaultLocale;
          const alreadyOnLogin = pathname.includes("/login") || pathname.includes(STAFF_LOGIN_PATH);

          if (!alreadyOnLogin) {
            window.location.href = `/${locale}${loginPathForPortal(rememberedLoginPortal())}`;
          }
        }

        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);
