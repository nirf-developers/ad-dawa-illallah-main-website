import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { RosterView } from "@/components/portal/roster-view";

export default async function TeachingRosterPage({ params }: { params: Promise<{ offeringId: string }> }) {
  const { offeringId } = await params;
  return (
    <PermissionGuard permission="COURSES_VIEW" fallback={<Forbidden />}>
      <RosterView offeringId={offeringId} />
    </PermissionGuard>
  );
}
