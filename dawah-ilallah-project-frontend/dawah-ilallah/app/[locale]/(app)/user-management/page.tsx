"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { UsersManager } from "@/components/org-admin/users/users-manager";

export default function Page() {
  return (
    <PermissionGuard permission="USER_MANAGEMENT" fallback={<Forbidden />}>
      <UsersManager />
    </PermissionGuard>
  );
}
