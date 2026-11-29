"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Search, UserRound, Users } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useRoster } from "@/lib/queries/analytics";
import type { RosterStudent } from "@/lib/api/analytics";
import { cn } from "@/lib/utils";
import { KpiGrid, KpiTile, LoadError, RateValue, RiskBadges, TableSkeleton, useFmt } from "./shared";
import { StatusBadge } from "./teaching-portal";

type SortKey = "name" | "attendance" | "missing" | "avg" | "activity";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const value = (r: RosterStudent, key: SortKey): number | string => {
  switch (key) {
    case "name":
      return r.student.name.toLowerCase();
    case "attendance":
      return r.attendance_rate ?? -1;
    case "missing":
      return r.assignments_missing;
    case "avg":
      return r.avg_score ?? -1;
    case "activity":
      return r.last_activity ? new Date(r.last_activity).getTime() : 0;
  }
};

function SortHeader({
  label,
  k,
  sort,
  onSort,
  className,
}: {
  label: string;
  k: SortKey;
  sort: Sort;
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === k;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={className}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className="-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-40")} aria-hidden />
      </button>
    </TableHead>
  );
}

function StudentDrawer({
  student,
  thresholds,
  onOpenChange,
}: {
  student: RosterStudent | null;
  thresholds: { attendance: number; missing: number; avg_score: number };
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("portal.roster");
  const f = useFmt();
  const s = student;
  return (
    <Sheet open={Boolean(s)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {s && (
          <>
            <SheetHeader>
              <SheetTitle>{s.student.name}</SheetTitle>
              <SheetDescription>
                {s.student.email || s.student.username}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-6 px-4 pb-6">
              {s.at_risk ? (
                <div className="rounded-lg bg-warning-soft p-3 text-sm">
                  <p className="mb-2 font-medium text-warning">{t("at_risk_because")}</p>
                  <RiskBadges reasons={s.risk_reasons} />
                </div>
              ) : (
                <p className="rounded-lg bg-success-soft p-3 text-sm font-medium text-success">{t("on_track")}</p>
              )}

              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-medium">{t("attendance")}</h3>
                  <RateValue value={s.attendance_rate} threshold={thresholds.attendance} className="text-sm" />
                </div>
                <Progress value={s.attendance_rate ?? 0} aria-label={t("attendance")} />
                <p className="text-xs text-muted-foreground">
                  {t("sessions_attended", { attended: s.sessions_attended, total: s.sessions_recorded })}
                </p>
              </section>

              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-medium">{t("assignments")}</h3>
                  <span className="tabular text-sm">
                    {t("submitted_of", { submitted: s.assignments_submitted, due: s.assignments_due })}
                  </span>
                </div>
                <p
                  className={cn(
                    "text-xs",
                    s.assignments_missing >= thresholds.missing ? "font-medium text-destructive" : "text-muted-foreground"
                  )}
                >
                  {t("missing_count", { count: s.assignments_missing })}
                </p>
              </section>

              <section className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-medium">{t("avg_score")}</h3>
                  <RateValue value={s.avg_score} threshold={thresholds.avg_score} className="text-sm" />
                </div>
                <Progress value={s.avg_score ?? 0} aria-label={t("avg_score")} />
                <p className="text-xs text-muted-foreground">{t("graded_items", { count: s.graded_items })}</p>
              </section>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("last_activity")}</dt>
                  <dd className="tabular">{s.last_activity ? f.relative(s.last_activity) : t("never")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("enrolled_on")}</dt>
                  <dd className="tabular">{f.dateLong(s.enrollment_date)}</dd>
                </div>
              </dl>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function RosterView({ offeringId }: { offeringId: string }) {
  const t = useTranslations("portal.roster");
  const f = useFmt();
  const { data, isPending, isError, refetch, error } = useRoster(offeringId);
  const [query, setQuery] = useState("");
  const [riskOnly, setRiskOnly] = useState(false);
  const [sort, setSort] = useState<Sort>({ key: "name", dir: "asc" });
  const [selected, setSelected] = useState<RosterStudent | null>(null);

  const onSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));

  const rows = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.results
      .filter((r) => !riskOnly || r.at_risk)
      .filter((r) => !q || `${r.student.name} ${r.student.username} ${r.student.email}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const va = value(a, sort.key);
        const vb = value(b, sort.key);
        const cmp = va < vb ? -1 : va > vb ? 1 : 0;
        return sort.dir === "asc" ? cmp : -cmp;
      });
  }, [data, query, riskOnly, sort]);

  const status = (error as { response?: { status?: number } } | null)?.response?.status;

  const back = (
    <Button variant="ghost" size="sm" asChild className="-ml-2">
      <Link href="/teaching">
        <ArrowLeft className="size-4" aria-hidden />
        {t("back")}
      </Link>
    </Button>
  );

  if (isError) {
    return (
      <div className="mx-auto w-full max-w-6xl p-4 md:p-8">
        {back}
        {status === 403 || status === 404 ? (
          <StateView icon={Users} title={t("unavailable_title")} description={t("unavailable_body")} />
        ) : (
          <LoadError onRetry={() => refetch()} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <div className="space-y-2">
        {back}
        <PageHeader
          title={data ? data.offering.course_title : t("title")}
          description={
            data
              ? [data.offering.course_code, data.offering.section_code, data.offering.term].filter(Boolean).join(" · ")
              : undefined
          }
          actions={data ? <StatusBadge status={data.offering.status} /> : null}
        />
      </div>

      <KpiGrid>
        <KpiTile label={t("kpi_students")} value={f.num(data?.summary.student_count)} loading={isPending} />
        <KpiTile
          label={t("kpi_attendance")}
          value={<RateValue value={data?.summary.attendance_rate} threshold={data?.thresholds.attendance} />}
          loading={isPending}
        />
        <KpiTile label={t("kpi_avg")} value={f.pct(data?.summary.avg_score)} loading={isPending} />
        <KpiTile
          label={t("kpi_at_risk")}
          value={
            <span className={cn((data?.summary.at_risk_count ?? 0) > 0 && "text-warning")}>
              {f.num(data?.summary.at_risk_count)}
            </span>
          }
          loading={isPending}
        />
      </KpiGrid>

      <section aria-labelledby="roster-title" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="roster-title" className="text-base font-semibold">
            {t("roster")}
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch id="risk-only" checked={riskOnly} onCheckedChange={setRiskOnly} />
              <Label htmlFor="risk-only" className="text-sm font-normal">
                {t("at_risk_only")}
              </Label>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("search_placeholder")}
                aria-label={t("search_placeholder")}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        {isPending ? (
          <TableSkeleton />
        ) : data.results.length === 0 ? (
          <StateView icon={UserRound} title={t("empty_title")} description={t("empty_body")} />
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("no_match")}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <caption className="sr-only">{t("table_caption")}</caption>
              <TableHeader>
                <TableRow>
                  <SortHeader label={t("col_student")} k="name" sort={sort} onSort={onSort} />
                  <SortHeader label={t("col_attendance")} k="attendance" sort={sort} onSort={onSort} className="text-right" />
                  <TableHead className="text-right">{t("col_submitted")}</TableHead>
                  <SortHeader label={t("col_missing")} k="missing" sort={sort} onSort={onSort} className="text-right" />
                  <SortHeader label={t("col_avg")} k="avg" sort={sort} onSort={onSort} className="text-right" />
                  <SortHeader label={t("col_activity")} k="activity" sort={sort} onSort={onSort} className="hidden md:table-cell" />
                  <TableHead>{t("col_flags")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow
                    key={r.student.id}
                    className={cn("cursor-pointer", r.at_risk && "bg-warning-soft/40 hover:bg-warning-soft/70")}
                    onClick={() => setSelected(r)}
                  >
                    <TableCell className="font-medium">
                      <button
                        type="button"
                        className="text-left hover:underline focus-visible:underline focus-visible:outline-none"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(r);
                        }}
                        aria-label={t("open_details", { name: r.student.name })}
                      >
                        {r.student.name}
                      </button>
                      {r.enrollment_status !== "active" && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {t(`enrollment_${r.enrollment_status}`)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <RateValue value={r.attendance_rate} threshold={data.thresholds.attendance} />
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {f.num(r.assignments_submitted)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "tabular text-right",
                        r.assignments_missing >= data.thresholds.missing && "font-medium text-destructive"
                      )}
                    >
                      {f.num(r.assignments_missing)}
                    </TableCell>
                    <TableCell className="text-right">
                      <RateValue value={r.avg_score} threshold={data.thresholds.avg_score} />
                    </TableCell>
                    <TableCell className="tabular hidden text-muted-foreground md:table-cell">
                      {r.last_activity ? f.relative(r.last_activity) : t("never")}
                    </TableCell>
                    <TableCell>
                      {r.at_risk ? <RiskBadges reasons={r.risk_reasons} /> : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {data && (
        <StudentDrawer
          student={selected}
          thresholds={data.thresholds}
          onOpenChange={(open) => !open && setSelected(null)}
        />
      )}
    </div>
  );
}
