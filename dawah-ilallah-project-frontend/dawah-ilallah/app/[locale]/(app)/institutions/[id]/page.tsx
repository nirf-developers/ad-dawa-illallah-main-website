"use client";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { InstitutionDetailClient } from "@/components/admin/institution-management/institution-detail-client";

export default function InstitutionDetailPage() {
    const t = useTranslations("orgAdmin.institutionDetail");
    const params = useParams();
    const id = params?.id as string;
    const institutionId = parseInt(id);

    if (isNaN(institutionId)) {
        return (
            <div className="p-6">
                <div role="alert" className="rounded-lg bg-destructive-soft p-6 text-destructive">
                    {t("invalid_id")}
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 bg-background min-h-screen">
            <div className="max-w-7xl mx-auto">
                <PermissionGuard permission="INSTITUTION_MANAGE" fallback={<Forbidden />}>
                    <InstitutionDetailClient id={institutionId} />
                </PermissionGuard>
            </div>
        </div>
    );
}
