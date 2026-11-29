"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeft, Building2, Edit, Trash2 } from "lucide-react";

import { StateView } from "@/components/app-shell/state-view";
import { InstitutionFormDialog } from "@/components/org-admin/institutions/institution-form-dialog";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter } from "@/i18n/navigation";
import { deleteInstitution, getInstitution, type Institution } from "@/lib/api/institutions";
import { useInstitutionStore } from "@/store/institution-store";
import { DepartmentManagementClient } from "./department-management-client";
import { InstitutionOverviewTab } from "./institution-overview-tab";

export function InstitutionDetailClient({ id }: { id: number }) {
    const t = useTranslations("orgAdmin.institutionDetail");
    const tInst = useTranslations("orgAdmin.institutions");
    const tCommon = useTranslations("orgAdmin.common");
    const router = useRouter();
    const confirm = useConfirm();
    const removeInstitution = useInstitutionStore((state) => state.removeInstitution);

    const [institution, setInstitution] = useState<Institution | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [showEditDialog, setShowEditDialog] = useState(false);

    const loadInstitution = useCallback(async () => {
        setIsLoading(true);
        setFailed(false);
        try {
            setInstitution(await getInstitution(id));
        } catch {
            setFailed(true);
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (id) loadInstitution();
    }, [id, loadInstitution]);

    const handleBack = () => router.push("/institutions");

    const handleDelete = async () => {
        if (!institution) return;
        const ok = await confirm({
            title: tInst("delete_title"),
            description: t("delete_body", { name: institution.name }),
            confirmLabel: tCommon("delete"),
            destructive: true,
        });
        if (!ok) return;
        try {
            await deleteInstitution(institution.id);
            removeInstitution(institution.id);
            toast.success(tInst("toast_deleted"));
            router.push("/institutions");
        } catch {
            toast.error(tCommon("toast_delete_failed"));
        }
    };

    if (isLoading && !institution) {
        return (
            <div className="space-y-6" role="status" aria-label={tCommon("loading")}>
                <Skeleton className="h-16 w-full max-w-md" />
                <Skeleton className="h-10 w-72" />
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
                </div>
            </div>
        );
    }

    if (failed || !institution) {
        return (
            <StateView
                tone="danger"
                icon={Building2}
                title={t("not_found_title")}
                description={t("not_found_body")}
                actions={
                    <Button onClick={handleBack} variant="outline" className="gap-2">
                        <ArrowLeft className="h-4 w-4" aria-hidden />
                        {t("back")}
                    </Button>
                }
            />
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-col items-start justify-between gap-6 border-b pb-6 md:flex-row md:items-center">
                <div className="flex min-w-0 items-center gap-4">
                    <Button variant="outline" size="icon" onClick={handleBack} className="h-10 w-10 shrink-0 rounded-full" aria-label={t("back")}>
                        <ArrowLeft className="h-5 w-5" />
                    </Button>
                    <div className="min-w-0 space-y-1">
                        <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{institution.name}</h1>
                        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{institution.code}</span>
                            <span aria-hidden>•</span>
                            <span>{t("type_line", { type: tInst.has(`type.${institution.type}`) ? tInst(`type.${institution.type}`) : institution.type })}</span>
                        </p>
                    </div>
                </div>

                <div className="flex w-full items-center gap-3 md:w-auto">
                    <Button onClick={() => setShowEditDialog(true)} variant="secondary" className="flex-1 gap-2 md:flex-none">
                        <Edit className="h-4 w-4" aria-hidden />
                        {t("edit")}
                    </Button>
                    <Button onClick={handleDelete} variant="destructive" className="flex-1 gap-2 md:flex-none">
                        <Trash2 className="h-4 w-4" aria-hidden />
                        {tCommon("delete")}
                    </Button>
                </div>
            </div>

            <Tabs defaultValue="overview" className="w-full">
                <TabsList className="mb-6 grid w-full grid-cols-2 lg:w-[400px]">
                    <TabsTrigger value="overview">{t("tab_overview")}</TabsTrigger>
                    <TabsTrigger value="departments">{t("tab_departments")}</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="mt-0">
                    <InstitutionOverviewTab institution={institution} />
                </TabsContent>

                <TabsContent value="departments" className="mt-0">
                    <div className="min-h-[300px] rounded-xl border bg-card p-4 shadow-sm sm:p-6">
                        <DepartmentManagementClient institutionId={id} embedded />
                    </div>
                </TabsContent>
            </Tabs>

            <InstitutionFormDialog
                open={showEditDialog}
                onOpenChange={(open) => {
                    setShowEditDialog(open);
                    if (!open) loadInstitution();
                }}
                institution={institution}
            />
        </div>
    );
}
