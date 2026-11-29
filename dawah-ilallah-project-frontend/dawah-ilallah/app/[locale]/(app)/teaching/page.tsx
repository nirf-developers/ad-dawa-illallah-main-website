import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { TeachingPortal } from "@/components/portal/teaching-portal";

export default function TeachingPage() {
  return (
    <PermissionGuard permission="COURSES_VIEW" fallback={<Forbidden />}>
      <TeachingPortal />
    </PermissionGuard>
  );
}
