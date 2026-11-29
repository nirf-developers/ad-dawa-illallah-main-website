import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { AssessmentsPageClient } from "@/components/admin/assessments/assessments-page-client";

export default function AssessmentsPage() {
    return (
        <PermissionGuard
            permission="COURSES_MANAGE"
            fallback={<Forbidden />}
        >
            <AssessmentsPageClient />
        </PermissionGuard>
    );
}
