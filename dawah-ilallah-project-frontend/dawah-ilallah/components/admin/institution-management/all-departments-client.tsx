"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Building2, Plus, Search } from "lucide-react";

import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deleteDepartment, type Department } from "@/lib/api/institutions";
import { hasAnyPermission } from "@/lib/navigation/app-nav";
import { useAuthStore } from "@/store/auth-store";
import { useInstitutionStore } from "@/store/institution-store";
import { DepartmentFormDialog } from "./department-form-dialog";
import { DepartmentTable } from "./department-table";

export function AllDepartmentsClient() {
    const t = useTranslations("orgAdmin.departments");
    const tCommon = useTranslations("orgAdmin.common");
    const confirm = useConfirm();
    const user = useAuthStore((s) => s.user);
    const canPickInstitution = hasAnyPermission(user, ["INSTITUTION_MANAGE"]);
    const ownInstitution = user?.institution ?? null;
    const {
        departments,
        deptTotalCount,
        deptSearchQuery,
        deptCurrentPage,
        deptRowsPerPage,
        setDeptSearchQuery,
        setDeptCurrentPage,
        fetchDepartments,
        institutions,
        fetchInstitutions,
    } = useInstitutionStore();

    const [showFormDialog, setShowFormDialog] = useState(false);
    const [formMode, setFormMode] = useState<"create" | "edit">("create");
    const [selectedDept, setSelectedDept] = useState<Department | null>(null);
    const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("all");
    const filterInstitution = selectedInstitutionId === "all" ? undefined : parseInt(selectedInstitutionId);

    useEffect(() => {
        if (canPickInstitution) fetchInstitutions();
    }, [fetchInstitutions, canPickInstitution]);

    useEffect(() => {
        fetchDepartments(filterInstitution);
    }, [fetchDepartments, deptSearchQuery, deptCurrentPage, deptRowsPerPage, filterInstitution]);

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
        if (!ok) return;
        try {
            await deleteDepartment(dept.id);
            await fetchDepartments(filterInstitution);
            toast.success(t("toast_deleted"));
        } catch {
            toast.error(tCommon("toast_delete_failed"));
        }
    };

    const pageCount = Math.max(1, Math.ceil(deptTotalCount / (deptRowsPerPage || 1)));

    return (
        <div className="space-y-6">
            <div className="flex flex-col items-stretch justify-between gap-4 rounded-lg border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
                <div className="flex w-full flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <Input
                            type="search"
                            aria-label={t("search_placeholder")}
                            placeholder={t("search_placeholder")}
                            className="pl-9"
                            value={deptSearchQuery}
                            onChange={(e) => setDeptSearchQuery(e.target.value)}
                        />
                    </div>
                    {canPickInstitution && (
                        <Select value={selectedInstitutionId} onValueChange={setSelectedInstitutionId}>
                            <SelectTrigger className="w-full sm:w-56" aria-label={t("filter_institution")}>
                                <Building2 className="mr-2 h-4 w-4 opacity-50" aria-hidden />
                                <SelectValue placeholder={t("all_institutions")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">{t("all_institutions")}</SelectItem>
                                {institutions?.map((inst) => (
                                    <SelectItem key={inst.id} value={inst.id.toString()}>{inst.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                </div>
                <Button onClick={() => openForm("create", null)} className="w-full gap-2 sm:w-auto">
                    <Plus className="h-4 w-4" aria-hidden />
                    {t("create")}
                </Button>
            </div>

            <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                <DepartmentTable onEdit={(d) => openForm("edit", d)} onDelete={handleDelete} showInstitution={canPickInstitution} />
            </div>

            <nav className="flex flex-wrap items-center justify-between gap-3 px-2 text-sm text-muted-foreground" aria-label={tCommon("pagination")}>
                <p className="tabular-nums">{t("showing", { shown: departments?.length || 0, total: deptTotalCount })}</p>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={deptCurrentPage === 1} onClick={() => setDeptCurrentPage(deptCurrentPage - 1)}>
                        {tCommon("previous_page")}
                    </Button>
                    <span className="font-medium tabular-nums">{tCommon("page_of", { page: deptCurrentPage, pages: pageCount })}</span>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={deptRowsPerPage * deptCurrentPage >= deptTotalCount}
                        onClick={() => setDeptCurrentPage(deptCurrentPage + 1)}
                    >
                        {tCommon("next_page")}
                    </Button>
                </div>
            </nav>

            <DepartmentFormDialog
                open={showFormDialog}
                onOpenChange={setShowFormDialog}
                department={selectedDept}
                mode={formMode}
                institutionId={!canPickInstitution ? ownInstitution : selectedInstitutionId === "all" ? null : parseInt(selectedInstitutionId)}
                canPickInstitution={canPickInstitution}
            />
        </div>
    );
}
