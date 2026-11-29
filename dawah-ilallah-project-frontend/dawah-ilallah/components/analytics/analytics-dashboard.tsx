"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { BarChart3, ClipboardCheck, GraduationCap, Hourglass, Users, Wallet } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useAnalyticsOverview } from "@/lib/queries/analytics";
import type { AnalyticsOverview } from "@/lib/api/analytics";
import { cn } from "@/lib/utils";
import { DeltaBadge, KpiGrid, KpiTile, LoadError, RateValue, RiskBadges, SectionTitle, useFmt } from "@/components/portal/shared";

const PRESETS = ["7", "30", "90", "custom"] as const;
type Preset = (typeof PRESETS)[number];

function Panel({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <SectionTitle description={description}>{title}</SectionTitle>
      {children}
    </section>
  );
}

function ChartSkeleton() {
  return <Skeleton className="h-56 w-full" aria-hidden />;
}

function HealthBadge({ health }: { health: "good" | "watch" | "critical" }) {
  const t = useTranslations("portal.analytics");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
        health === "good" && "bg-success-soft text-success",
        health === "watch" && "bg-warning-soft text-warning",
        health === "critical" && "bg-destructive-soft text-destructive"
      )}
    >
      {t(`health_${health}`)}
    </span>
  );
}

function Charts({ data }: { data: AnalyticsOverview }) {
  const t = useTranslations("portal.analytics");
  const f = useFmt();
  const enrollConfig = { count: { label: t("chart_enrollments"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const attendConfig = { rate: { label: t("chart_attendance"), color: "var(--chart-2)" } } satisfies ChartConfig;
  const revenueConfig = { amount: { label: t("chart_revenue"), color: "var(--chart-1)" } } satisfies ChartConfig;
  const { series } = data;
  const hasRevenue = data.kpis.revenue !== null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title={t("chart_enrollments")} description={t("chart_enrollments_desc")}>
        {series.enrollments_per_week.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("no_data")}</p>
        ) : (
          <ChartContainer config={enrollConfig} className="h-56 w-full">
            <BarChart data={series.enrollments_per_week} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} tickFormatter={(v) => f.date(v)} minTickGap={16} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
              <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => f.dateLong(String(v))} />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </Panel>

      <Panel title={t("chart_attendance")} description={t("chart_attendance_desc")}>
        {series.attendance_per_week.every((p) => p.rate === null) ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t("no_data")}</p>
        ) : (
          <ChartContainer config={attendConfig} className="h-56 w-full">
            <LineChart data={series.attendance_per_week} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="week" tickLine={false} axisLine={false} tickFormatter={(v) => f.date(v)} minTickGap={16} />
              <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => f.pct(v)} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(v) => f.dateLong(String(v))}
                    formatter={(v) => <span className="tabular font-medium">{f.pct(Number(v), 1)}</span>}
                  />
                }
              />
              <Line dataKey="rate" type="monotone" stroke="var(--color-rate)" strokeWidth={2} dot={false} connectNulls />
            </LineChart>
          </ChartContainer>
        )}
      </Panel>

      {hasRevenue && (
        <Panel title={t("chart_revenue")} description={t("chart_revenue_desc")}>
          {series.revenue_per_month.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("no_data")}</p>
          ) : (
            <ChartContainer config={revenueConfig} className="h-56 w-full">
              <BarChart data={series.revenue_per_month} accessibilityLayer>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(v))}
                />
                <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v) => f.num(v)} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(v) => <span className="tabular font-medium">{f.money(Number(v))}</span>}
                    />
                  }
                />
                <Bar dataKey="amount" fill="var(--color-amount)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </Panel>
      )}
    </div>
  );
}

export function AnalyticsDashboard() {
  const t = useTranslations("portal.analytics");
  const f = useFmt();
  const [preset, setPreset] = useState<Preset>("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const customReady = preset === "custom" && from && to && from <= to;
  const params = preset === "custom" ? (customReady ? { from, to } : { days: 30 }) : { days: Number(preset) };
  const { data, isPending, isError, refetch, isFetching } = useAnalyticsOverview(params);

  const k = data?.kpis;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <PageHeader
        title={t("title")}
        description={
          data ? t("range_description", { from: f.dateLong(data.range.from), to: f.dateLong(data.range.to) }) : t("description")
        }
        actions={
          <ToggleGroup
            type="single"
            variant="outline"
            value={preset}
            onValueChange={(v) => v && setPreset(v as Preset)}
            aria-label={t("range_label")}
          >
            {PRESETS.map((p) => (
              <ToggleGroupItem key={p} value={p} className="px-3">
                {p === "custom" ? t("range_custom") : t("range_days", { days: Number(p) })}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />

      {preset === "custom" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="range-from">{t("from")}</Label>
            <Input id="range-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="range-to">{t("to")}</Label>
            <Input id="range-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
          {!customReady && <p className="pb-2 text-sm text-muted-foreground">{t("pick_range")}</p>}
        </div>
      )}

      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (
        <div className={cn("space-y-6 transition-opacity", isFetching && !isPending && "opacity-70")} aria-busy={isFetching}>
          <KpiGrid className="lg:grid-cols-3 xl:grid-cols-4">
            <KpiTile
              icon={Users}
              label={t("kpi_students")}
              value={f.num(k?.students)}
              footer={k && <span className="text-xs text-muted-foreground">{t("kpi_active_enrollments", { count: k.active_enrollments })}</span>}
              loading={isPending}
            />
            <KpiTile
              icon={GraduationCap}
              label={t("kpi_new_enrollments")}
              value={f.num(k?.new_enrollments.current)}
              footer={k && <DeltaBadge current={k.new_enrollments.current} previous={k.new_enrollments.previous} />}
              loading={isPending}
            />
            <KpiTile
              icon={Hourglass}
              label={k?.pending_source === "enrollments" ? t("kpi_pending_enrollments") : t("kpi_pending_requests")}
              value={
                <span className={cn((k?.pending_requests ?? 0) > 0 && "text-warning")}>{f.num(k?.pending_requests)}</span>
              }
              footer={
                k && (k.pending_requests > 0 ? (
                  <Link href="/enrollment-requests" className="text-xs font-medium text-primary hover:underline">
                    {t("review")}
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("all_clear")}</span>
                ))
              }
              loading={isPending}
            />
            <KpiTile
              icon={ClipboardCheck}
              label={t("kpi_attendance")}
              value={f.pct(k?.attendance_rate.current, 1)}
              footer={k && <DeltaBadge mode="points" current={k.attendance_rate.current} previous={k.attendance_rate.previous} />}
              loading={isPending}
            />
            {(isPending || k?.revenue) && (
              <KpiTile
                icon={Wallet}
                label={t("kpi_revenue")}
                value={f.money(k?.revenue?.current)}
                footer={
                  k?.revenue && (
                    <span className="flex flex-col gap-0.5">
                      <DeltaBadge current={k.revenue.current} previous={k.revenue.previous} />
                      {k.revenue.pending_payments > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {t("kpi_pending_payments", { count: k.revenue.pending_payments })}
                        </span>
                      )}
                    </span>
                  )
                }
                loading={isPending}
              />
            )}
            <KpiTile
              icon={BarChart3}
              label={t("kpi_completion")}
              value={f.pct(k?.completion_rate)}
              footer={k && <span className="text-xs text-muted-foreground">{t("kpi_completion_hint")}</span>}
              loading={isPending}
            />
          </KpiGrid>

          {isPending ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <ChartSkeleton />
              <ChartSkeleton />
            </div>
          ) : (
            data && <Charts data={data} />
          )}

          {data && (
            <div className="grid gap-4 xl:grid-cols-2">
              <Panel title={t("top_courses")} description={t("top_courses_desc")}>
                {data.top_courses.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">{t("no_data")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <caption className="sr-only">{t("top_courses")}</caption>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("col_course")}</TableHead>
                          <TableHead className="text-right">{t("col_enrollments")}</TableHead>
                          <TableHead className="text-right">{t("col_new")}</TableHead>
                          <TableHead className="text-right">{t("col_completion")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.top_courses.map((c) => (
                          <TableRow key={c.course_id}>
                            <TableCell>
                              <span className="font-medium">{c.title}</span>
                              <span className="ml-2 text-xs text-muted-foreground">{c.code}</span>
                            </TableCell>
                            <TableCell className="tabular text-right">{f.num(c.enrollments)}</TableCell>
                            <TableCell className="tabular text-right">{f.num(c.new)}</TableCell>
                            <TableCell className="tabular text-right">{f.pct(c.completion_rate)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Panel>

              <Panel title={t("offering_health")} description={t("offering_health_desc")}>
                {data.offering_health.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">{t("no_data")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <caption className="sr-only">{t("offering_health")}</caption>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("col_offering")}</TableHead>
                          <TableHead className="text-right">{t("col_students")}</TableHead>
                          <TableHead className="text-right">{t("col_attendance")}</TableHead>
                          <TableHead className="text-right">{t("col_avg")}</TableHead>
                          <TableHead>{t("col_health")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.offering_health.map((o) => (
                          <TableRow key={o.id}>
                            <TableCell>
                              <Link href={`/teaching/${o.id}`} className="font-medium hover:underline">
                                {o.label}
                              </Link>
                            </TableCell>
                            <TableCell className="tabular text-right">{f.num(o.student_count)}</TableCell>
                            <TableCell className="text-right">
                              <RateValue value={o.attendance_rate} threshold={data.thresholds.attendance} />
                            </TableCell>
                            <TableCell className="tabular text-right">{f.pct(o.avg_score)}</TableCell>
                            <TableCell>
                              <HealthBadge health={o.health} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Panel>
            </div>
          )}

          {data && (
            <Panel
              title={t("at_risk")}
              description={t("at_risk_desc", { shown: data.at_risk.length, total: data.at_risk_total })}
            >
              {data.at_risk.length === 0 ? (
                <StateView
                  icon={Users}
                  title={t("at_risk_empty_title")}
                  description={t("at_risk_empty_body")}
                  className="py-8 md:py-10"
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <caption className="sr-only">{t("at_risk")}</caption>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("col_student")}</TableHead>
                        <TableHead>{t("col_offering")}</TableHead>
                        <TableHead className="text-right">{t("col_attendance")}</TableHead>
                        <TableHead className="text-right">{t("col_missing")}</TableHead>
                        <TableHead className="text-right">{t("col_avg")}</TableHead>
                        <TableHead>{t("col_flags")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.at_risk.map((r) => (
                        <TableRow key={`${r.student.id}-${r.offering.id}`}>
                          <TableCell className="font-medium">{r.student.name}</TableCell>
                          <TableCell>
                            <Link href={`/teaching/${r.offering.id}`} className="hover:underline">
                              {r.offering.label}
                            </Link>
                          </TableCell>
                          <TableCell className="text-right">
                            <RateValue value={r.attendance_rate} threshold={data.thresholds.attendance} />
                          </TableCell>
                          <TableCell className="tabular text-right">{f.num(r.assignments_missing)}</TableCell>
                          <TableCell className="text-right">
                            <RateValue value={r.avg_score} threshold={data.thresholds.avg_score} />
                          </TableCell>
                          <TableCell>
                            <RiskBadges reasons={r.risk_reasons} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
