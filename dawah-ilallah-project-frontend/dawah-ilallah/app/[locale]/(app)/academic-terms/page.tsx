import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { AcademicTermManagementClient } from "@/components/admin/academic-term-management/academic-term-management-client";

export default function AcademicTermsPage() {
  return (
    <PermissionGuard permission="ACADEMIC_TERM_MANAGE" fallback={<Forbidden />}>
      <AcademicTermManagementClient />
    </PermissionGuard>
  );
}
