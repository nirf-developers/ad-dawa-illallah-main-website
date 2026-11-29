"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { FormResponsesDashboard } from "@/components/org-admin/form-responses/form-responses";

export default function FormResponsesPage() {
  return (
    <PermissionGuard permission="FORMS_VIEW" fallback={<Forbidden />}>
      <FormResponsesDashboard />
    </PermissionGuard>
  );
}
