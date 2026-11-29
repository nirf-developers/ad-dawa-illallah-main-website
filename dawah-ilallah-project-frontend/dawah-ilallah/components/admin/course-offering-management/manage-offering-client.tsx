"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft, BookOpen, ClipboardList, RefreshCw, Trophy, Users } from "lucide-react";

import { useCourseOffering } from "@/lib/queries/academics";
import { Link } from "@/i18n/navigation";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminPage } from "@/components/academics-admin/list-parts";
import { OfferingStatusBadge } from "@/components/academics-admin/status-badge";
import { useAcademicFormat } from "@/components/academics-admin/utils";
import { OfferingOverviewTab } from "./offering-overview-tab";
import { OfferingEnrollmentsTab } from "./offering-enrollments-tab";
import { OfferingAssessmentsTab } from "./offering-assessments-tab";
import { OfferingResultsTab } from "./offering-results-tab";

export function ManageOfferingClient({ offeringId }: { offeringId: number }) {
  const t = useTranslations("academicsAdmin.offerings");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();
  const { data: offering, isPending, isError, refetch } = useCourseOffering(offeringId);

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2 w-fit text-muted-foreground" asChild>
      <Link href="/course-offerings">
        <ArrowLeft aria-hidden /> {t("back")}
      </Link>
    </Button>
  );

  if (isPending) {
    return (
      <AdminPage>
        <div className="space-y-4" role="status" aria-label={tc("loading")}>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </AdminPage>
    );
  }

  if (isError || !offering) {
    return (
      <AdminPage>
        {back}
        <StateView
          icon={BookOpen}
          tone="danger"
          title={t("error_load_one")}
          description={tc("error_hint")}
          actions={
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw aria-hidden /> {tc("retry")}
            </Button>
          }
        />
      </AdminPage>
    );
  }

  const name = offering.course_name || offering.course_details?.title || "—";

  return (
    <AdminPage>
      {back}
      <PageHeader
        title={`${name} · ${t("section_label", { code: offering.section_code })}`}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <OfferingStatusBadge status={offering.status} />
            <span>{offering.academic_term_name || offering.term_details?.name}</span>
            <span className="tabular">{f.range(offering.start_date, offering.end_date)}</span>
          </span>
        }
      />

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start sm:w-fit">
          <TabsTrigger value="overview">
            <BookOpen aria-hidden /> {t("tab_overview")}
          </TabsTrigger>
          <TabsTrigger value="enrollments">
            <Users aria-hidden /> {t("tab_students")}
          </TabsTrigger>
          <TabsTrigger value="assessments">
            <ClipboardList aria-hidden /> {t("tab_assessments")}
          </TabsTrigger>
          <TabsTrigger value="results">
            <Trophy aria-hidden /> {t("tab_results")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-6">
          <OfferingOverviewTab offering={offering} />
        </TabsContent>
        <TabsContent value="enrollments" className="mt-6">
          <OfferingEnrollmentsTab offering={offering} />
        </TabsContent>
        <TabsContent value="assessments" className="mt-6">
          <OfferingAssessmentsTab offering={offering} />
        </TabsContent>
        <TabsContent value="results" className="mt-6">
          <OfferingResultsTab offering={offering} />
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}
