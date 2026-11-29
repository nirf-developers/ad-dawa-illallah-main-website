"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCheck, ChevronLeft, ChevronRight, ClipboardCheck, FileText, PenLine, TriangleAlert } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useAuthStore } from "@/store/auth-store";
import { hasAnyPermission } from "@/lib/navigation/app-nav";
import { useGradingQueue } from "@/lib/queries/analytics";
import type { GradingQueueParams, QueueItem, QueueItemType } from "@/lib/api/analytics";
import { cn } from "@/lib/utils";
import { KpiGrid, KpiTile, LoadError, TableSkeleton, useFmt } from "./shared";

const PAGE_SIZE = 25;
const ALL = "all";

function QueueRow({ item }: { item: QueueItem }) {
  const t = useTranslations("portal.grading");
  const f = useFmt();
  const Icon = item.type === "exam" ? FileText : PenLine;
  return (
    <li>
      <Link
        href={item.url}
        className="group flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:bg-accent/50"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 basis-56">
          <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {item.student.name} · {item.offering.label}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{t(`type_${item.type}`)}</Badge>
          {item.overdue && (
            <Badge variant="outline" className="border-transparent bg-warning-soft text-warning">
              <TriangleAlert className="size-3" aria-hidden />
              {t("waiting_long")}
            </Badge>
          )}
          {item.late && !item.overdue && (
            <Badge variant="outline" className="border-transparent bg-muted text-muted-foreground">
              {t("late")}
            </Badge>
          )}
        </span>
        <span className="tabular w-32 shrink-0 text-xs text-muted-foreground sm:text-right">
          {item.submitted_at ? t("submitted_ago", { when: f.relative(item.submitted_at) }) : "—"}
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-primary">
          {t("grade")}
          <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

export function GradingQueueView() {
  const t = useTranslations("portal.grading");
  const f = useFmt();
  const user = useAuthStore((s) => s.user);
  const allowed = hasAnyPermission(user, ["ASSIGNMENTS_GRADE", "EXAMS_GRADE", "COURSES_MANAGE"]);
  const search = useSearchParams();
  const initialOffering = Number(search.get("offering")) || undefined;

  const [offering, setOffering] = useState<number | undefined>(initialOffering);
  const [type, setType] = useState<QueueItemType | undefined>();
  const [overdue, setOverdue] = useState(false);
  const [order, setOrder] = useState<"oldest" | "newest">("oldest");
  const [scopeAll, setScopeAll] = useState(false);
  const [page, setPage] = useState(1);

  const params: GradingQueueParams = {
    offering,
    type,
    overdue,
    order,
    all: scopeAll,
    page,
    page_size: PAGE_SIZE,
  };
  const { data, isPending, isError, refetch, isFetching } = useGradingQueue(params, allowed);

  if (!allowed) return <Forbidden />;

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const filtered = Boolean(offering || type || overdue);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-8">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          data?.can_view_all ? (
            <div className="flex items-center gap-2">
              <Switch
                id="queue-scope"
                checked={scopeAll || data.scope === "institution"}
                disabled={data.scope === "institution" && !scopeAll}
                onCheckedChange={(v) =>
                  reset(() => {
                    setScopeAll(v);
                    setOffering(undefined);
                  })
                }
              />
              <Label htmlFor="queue-scope" className="text-sm font-normal">
                {t("all_offerings")}
              </Label>
            </div>
          ) : null
        }
      />

      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (
        <>
          <KpiGrid>
            <KpiTile label={t("kpi_total")} value={f.num(data?.counts.total)} loading={isPending} />
            <KpiTile label={t("kpi_assignments")} value={f.num(data?.counts.assignment)} loading={isPending} />
            <KpiTile label={t("kpi_exams")} value={f.num(data?.counts.exam)} loading={isPending} />
            <KpiTile
              label={t("kpi_overdue")}
              value={
                <span className={cn((data?.counts.overdue ?? 0) > 0 && "text-warning")}>
                  {f.num(data?.counts.overdue)}
                </span>
              }
              footer={
                data ? (
                  <span className="text-xs text-muted-foreground">{t("overdue_hint", { days: data.sla_days })}</span>
                ) : undefined
              }
              loading={isPending}
            />
          </KpiGrid>

          <div className="flex flex-wrap items-center gap-3" role="group" aria-label={t("filters")}>
            <ToggleGroup
              type="single"
              variant="outline"
              value={type ?? ALL}
              onValueChange={(v) => v && reset(() => setType(v === ALL ? undefined : (v as QueueItemType)))}
              aria-label={t("filter_type")}
            >
              <ToggleGroupItem value={ALL} className="px-3">
                {t("type_all")}
              </ToggleGroupItem>
              <ToggleGroupItem value="assignment" className="px-3">
                {t("type_assignment")}
              </ToggleGroupItem>
              <ToggleGroupItem value="exam" className="px-3">
                {t("type_exam")}
              </ToggleGroupItem>
            </ToggleGroup>

            <Select
              value={offering ? String(offering) : ALL}
              onValueChange={(v) => reset(() => setOffering(v === ALL ? undefined : Number(v)))}
            >
              <SelectTrigger className="w-full sm:w-64" aria-label={t("filter_offering")}>
                <SelectValue placeholder={t("filter_offering")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("all_courses")}</SelectItem>
                {data?.offerings.map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label} ({f.num(o.count)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={order} onValueChange={(v) => reset(() => setOrder(v as "oldest" | "newest"))}>
              <SelectTrigger className="w-40" aria-label={t("sort")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="oldest">{t("sort_oldest")}</SelectItem>
                <SelectItem value="newest">{t("sort_newest")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Switch id="overdue-only" checked={overdue} onCheckedChange={(v) => reset(() => setOverdue(v))} />
              <Label htmlFor="overdue-only" className="text-sm font-normal">
                {t("overdue_only")}
              </Label>
            </div>
          </div>

          {isPending ? (
            <TableSkeleton rows={8} />
          ) : data.results.length === 0 ? (
            filtered ? (
              <StateView
                icon={ClipboardCheck}
                title={t("no_match_title")}
                description={t("no_match_body")}
                actions={
                  <Button
                    variant="outline"
                    onClick={() =>
                      reset(() => {
                        setOffering(undefined);
                        setType(undefined);
                        setOverdue(false);
                      })
                    }
                  >
                    {t("clear_filters")}
                  </Button>
                }
              />
            ) : (
              <StateView icon={CheckCheck} title={t("empty_title")} description={t("empty_body")} />
            )
          ) : (
            <section aria-label={t("list_label")} aria-busy={isFetching} className="space-y-3">
              <ul className={cn("space-y-2 transition-opacity", isFetching && "opacity-70")}>
                {data.results.map((item) => (
                  <QueueRow key={item.key} item={item} />
                ))}
              </ul>
              {data.total_pages > 1 && (
                <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3 pt-2">
                  <p className="tabular text-sm text-muted-foreground">
                    {t("page_of", { page: data.page, total: data.total_pages })}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                      <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
                      {t("previous")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= data.total_pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      {t("next")}
                      <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                    </Button>
                  </div>
                </nav>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
