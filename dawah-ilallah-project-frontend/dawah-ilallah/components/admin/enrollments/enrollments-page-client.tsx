"use client";

import { useTranslations } from "next-intl";
import { GraduationCap, RefreshCw } from "lucide-react";

import { OfferingEnrollmentsTab } from "@/components/admin/course-offering-management/offering-enrollments-tab";
import { Link } from "@/i18n/navigation";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminPage } from "@/components/academics-admin/list-parts";
import { OfferingStatusBadge } from "@/components/academics-admin/status-badge";
import { OfferingPicker, useManageableOfferings } from "@/components/academics-admin/offering-picker";
import { useOfferingParam } from "@/components/academics-admin/use-offering-param";
import { useAcademicFormat } from "@/components/academics-admin/utils";

export function EnrollmentsPageClient() {
  const t = useTranslations("academicsAdmin.enrollments");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();
  const { offerings, isPending, isError, refetch } = useManageableOfferings();
  const [offeringId, setOfferingId] = useOfferingParam();
  const offering = offerings.find((o) => o.id === offeringId) ?? null;

  return (
    <AdminPage>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<OfferingPicker offerings={offerings} value={offeringId} onChange={setOfferingId} loading={isPending} />}
      />

      {isPending ? (
        <Skeleton className="h-64 w-full rounded-lg" role="status" aria-label={tc("loading")} />
      ) : isError ? (
        <StateView
          icon={GraduationCap}
          tone="danger"
          title={t("error_offerings")}
          description={tc("error_hint")}
          actions={
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw aria-hidden /> {tc("retry")}
            </Button>
          }
        />
      ) : offerings.length === 0 ? (
        <StateView icon={GraduationCap} title={t("no_offerings_title")} description={t("no_offerings_body")} />
      ) : !offering ? (
        <StateView icon={GraduationCap} title={t("pick_title")} description={t("pick_body")} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <OfferingStatusBadge status={offering.status} />
            <span>{offering.academic_term_name}</span>
            <span className="tabular">{f.range(offering.start_date, offering.end_date)}</span>
            <Link href={`/course-offerings/${offering.id}`} className="text-primary hover:underline">
              {t("open_offering")}
            </Link>
          </div>
          <OfferingEnrollmentsTab key={offering.id} offering={offering} />
        </div>
      )}
    </AdminPage>
  );
}
