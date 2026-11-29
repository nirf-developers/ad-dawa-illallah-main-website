import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { CourseManagementClient } from "@/components/admin/course-management/course-management-client";

export default function CoursesPage() {
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <CourseManagementClient />
    </PermissionGuard>
  );
}
