import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { CourseOfferingManagementClient } from "@/components/admin/course-offering-management/course-offering-management-client";

export default function CourseOfferingsPage() {
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <CourseOfferingManagementClient />
    </PermissionGuard>
  );
}
