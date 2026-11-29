import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { AttendancePageClient } from "@/components/admin/attendance/attendance-page-client";

export default function AttendancePage() {
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <Suspense fallback={null}>
        <AttendancePageClient />
      </Suspense>
    </PermissionGuard>
  );
}
