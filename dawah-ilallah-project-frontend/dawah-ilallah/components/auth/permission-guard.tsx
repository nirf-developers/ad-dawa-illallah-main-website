"use client";

import { useAuthStore } from "@/store/auth-store";
import { ReactNode } from "react";

interface PermissionGuardProps {
    permission: string;
    children?: ReactNode;
    fallback?: ReactNode;
}

export function PermissionGuard({ permission, children, fallback = null }: PermissionGuardProps) {
    const hasPermission = useAuthStore((state) => state.hasPermission(permission));

    if (!hasPermission) {
        return <>{fallback}</>;
    }

    return <>{children}</>;
}
