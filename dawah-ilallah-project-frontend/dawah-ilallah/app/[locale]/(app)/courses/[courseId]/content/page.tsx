import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { CourseContentManager } from "@/components/admin/course-management/content/course-content-manager";

export default async function CourseContentPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <CourseContentManager courseId={Number(courseId)} />
    </PermissionGuard>
  );
}
