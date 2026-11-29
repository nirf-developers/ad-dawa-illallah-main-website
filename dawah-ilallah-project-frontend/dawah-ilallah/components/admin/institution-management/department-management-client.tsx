"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeft, Plus } from "lucide-react";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { deleteDepartment, getInstitution, type Department, type Institution } from "@/lib/api/institutions";
import { useInstitutionStore } from "@/store/institution-store";
import { DepartmentFormDialog } from "./department-form-dialog";
import { DepartmentTable } from "./department-table";

export function DepartmentManagementClient({ institutionId, embedded = false }: { institutionId: number; embedded?: boolean }) {
    const t = useTranslations("orgAdmin.departments");
    const tCommon = useTranslations("orgAdmin.common");
    const confirm = useConfirm();
    const router = useRouter();
    const fetchDepartments = useInstitutionStore((state) => state.fetchDepartments);

    const [institution, setInstitution] = useState<Institution | null>(null);
    const [showFormDialog, setShowFormDialog] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [selectedDept, setSelectedDept] = useState<Department | null>(null);

    useEffect(() => {
        if (!institutionId) return;
        fetchDepartments(institutionId);
        getInstitution(institutionId).then(setInstitution).catch(() => setInstitution(null));
    }, [fetchDepartments, institutionId]);

    const openForm = (mode: "create" | "edit", dept: Department | null) => {
        setSelectedDept(dept);
        setFormMode(mode);
        setShowFormDialog(true);
    };

    const handleDelete = async (dept: Department) => {
        const ok = await confirm({
            title: t("delete_title"),
            description: t("delete_body", { name: dept.name }),
            confirmLabel: tCommon("delete"),
            destructive: true,
        });
        if (!ok || !institutionId) return;
        try {
            await deleteDepartment(dept.id);
            await fetchDepartments(institutionId);
            toast.success(t("toast_deleted"));
        } catch {
            toast.error(tCommon("toast_delete_failed"));
        }
    };

    const addButton = (
        <PermissionGuard permission="DEPARTMENT_MANAGE">
            <Button onClick={() => openForm("create", null)} size={embedded ? "sm" : "default"} className="w-full gap-2 sm:w-auto">
                <Plus className="h-4 w-4" aria-hidden />
                {t("create")}
            </Button>
        </PermissionGuard>
    );

    return (
        <div className="space-y-6">
            {embedded ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-medium">{t("title")}</h2>
                    {addButton}
                </div>
            ) : (
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                        <Button variant="outline" size="icon" onClick={() => router.push("/institutions")} className="h-8 w-8 rounded-full" aria-label={t("back_to_institutions")}>
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <div>
                            <h1 className="text-xl font-semibold">
                                {institution ? t("institution_heading", { name: institution.name }) : t("title")}
                            </h1>
                            <p className="text-sm text-muted-foreground">{t("institution_description")}</p>
                        </div>
                    </div>
                    {addButton}
                </div>
            )}

            <div className="overflow-hidden rounded-lg border">
                <DepartmentTable onEdit={(d) => openForm("edit", d)} onDelete={handleDelete} showInstitution={false} />
            </div>

            <DepartmentFormDialog
                open={showFormDialog}
                onOpenChange={setShowFormDialog}
                department={selectedDept}
                institutionId={institutionId}
                mode={formMode}
            />
        </div>
    );
}
