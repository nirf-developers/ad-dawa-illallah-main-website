"use client";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { useParams } from "next/navigation";
import { DepartmentManagementClient } from "@/components/admin/institution-management/department-management-client";

export default function InstitutionDepartmentsPage() {
    const params = useParams();
    const id = params.id as string;
    const institutionId = parseInt(id);

    return (
        <div className="p-6 bg-background min-h-screen">
            <div className="max-w-7xl mx-auto">
                <PermissionGuard permission="DEPARTMENT_MANAGE" fallback={<Forbidden />}>
                    <DepartmentManagementClient institutionId={institutionId} />
                </PermissionGuard>
            </div>
        </div>
    );
}
