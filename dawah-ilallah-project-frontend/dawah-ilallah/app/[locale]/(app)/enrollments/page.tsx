import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { EnrollmentsPageClient } from "@/components/admin/enrollments/enrollments-page-client";

export default function EnrollmentsPage() {
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <Suspense fallback={null}>
        <EnrollmentsPageClient />
      </Suspense>
    </PermissionGuard>
  );
}
