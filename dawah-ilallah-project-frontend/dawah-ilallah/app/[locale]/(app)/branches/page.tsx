"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { BranchesManager } from "@/components/org-admin/branches/branches-manager";

export default function BranchesPage() {
  return (
    <PermissionGuard permission="CONTENT_MANAGE" fallback={<Forbidden />}>
      <BranchesManager />
    </PermissionGuard>
  );
}
