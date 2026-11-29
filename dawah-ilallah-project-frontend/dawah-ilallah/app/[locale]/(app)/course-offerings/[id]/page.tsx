import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { ManageOfferingClient } from "@/components/admin/course-offering-management/manage-offering-client";

export default async function ManageOfferingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PermissionGuard permission="COURSES_MANAGE" fallback={<Forbidden />}>
      <ManageOfferingClient offeringId={Number.parseInt(id, 10)} />
    </PermissionGuard>
  );
}
