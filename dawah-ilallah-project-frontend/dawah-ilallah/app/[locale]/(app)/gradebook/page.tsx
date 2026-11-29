import { Forbidden } from "@/components/auth/forbidden";
import { PermissionGuard } from "@/components/auth/permission-guard";
import StaffGradebook from "@/components/gradebook/staff-gradebook";

export default function GradebookPage() {
    return (
        <PermissionGuard permission="COURSES_VIEW" fallback={<Forbidden />}>
            <StaffGradebook />
        </PermissionGuard>
    );
}
