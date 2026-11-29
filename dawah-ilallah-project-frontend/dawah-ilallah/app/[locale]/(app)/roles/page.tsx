"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { RolesManager } from "@/components/org-admin/roles/roles-manager";

export default function Page() {
  return (
    <PermissionGuard permission="USER_MANAGEMENT" fallback={<Forbidden />}>
      <RolesManager />
    </PermissionGuard>
  );
}
