"use client";

import { useAuthStore } from "@/store/auth-store";

export function usePermission(message?: string) {
    const hasPermission = useAuthStore((state) => state.hasPermission);
    const isLoading = useAuthStore((state) => state.loading);

    return {
        hasPermission,
        isLoading,
    };
}
