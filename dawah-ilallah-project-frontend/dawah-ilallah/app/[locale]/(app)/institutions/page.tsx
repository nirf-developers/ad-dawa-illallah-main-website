"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { InstitutionsManager } from "@/components/org-admin/institutions/institutions-manager";

export default function InstitutionsPage() {
  return (
    <PermissionGuard permission="INSTITUTION_MANAGE" fallback={<Forbidden />}>
      <InstitutionsManager />
    </PermissionGuard>
  );
}
