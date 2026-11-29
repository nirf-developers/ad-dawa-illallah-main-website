import { Suspense } from "react";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { RoutinePlannerClient } from "@/components/admin/routine-planner/routine-planner-client";

export default function RoutinePlannerPage() {
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      {/* useSearchParams() inside needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <RoutinePlannerClient />
      </Suspense>
    </PermissionGuard>
  );
}
