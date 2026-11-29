import { getTranslations } from "next-intl/server";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { PageHeader } from "@/components/app-shell/state-view";
import { AllDepartmentsClient } from "@/components/admin/institution-management/all-departments-client";

export default async function DepartmentsPage() {
    const t = await getTranslations("orgAdmin.departments");
    return (
        <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
            <PermissionGuard permission="DEPARTMENT_MANAGE" fallback={<Forbidden />}>
                <PageHeader title={t("title")} description={t("description")} />
                <AllDepartmentsClient />
            </PermissionGuard>
        </div>
    );
}
