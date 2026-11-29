"use client";

import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleAlert, Minus, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import type { RiskReason } from "@/lib/api/analytics";
import { cn } from "@/lib/utils";

/** Locale-aware number helpers (Bengali digits under `bn`). */
export function useFmt() {
  const format = useFormatter();
  return {
    pct: (v: number | null | undefined, digits = 0) =>
      v === null || v === undefined
        ? "—"
        : format.number(v / 100, { style: "percent", maximumFractionDigits: digits }),
    num: (v: number | null | undefined) => (v === null || v === undefined ? "—" : format.number(v)),
    money: (v: number | null | undefined) =>
      v === null || v === undefined
        ? "—"
        : `৳${format.number(v, { maximumFractionDigits: 0 })}`,
    date: (v: string | Date | null | undefined) =>
      v ? format.dateTime(typeof v === "string" ? new Date(v) : v, { day: "numeric", month: "short" }) : "—",
    dateLong: (v: string | Date | null | undefined) =>
      v
        ? format.dateTime(typeof v === "string" ? new Date(v) : v, {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "—",
    dateTime: (v: string | Date | null | undefined) =>
      v
        ? format.dateTime(typeof v === "string" ? new Date(v) : v, {
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })
        : "—",
    relative: (v: string | Date | null | undefined) =>
      v ? format.relativeTime(typeof v === "string" ? new Date(v) : v, new Date()) : "—",
    /** "14:30:00" -> localized time */
    time: (v: string | null | undefined) => {
      if (!v) return "";
      const [h, m] = v.split(":").map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return format.dateTime(d, { hour: "numeric", minute: "2-digit" });
    },
  };
}

/** A percentage that turns to the danger tone (with an icon, not colour alone) below a threshold. */
export function RateValue({
  value,
  threshold,
  className,
}: {
  value: number | null | undefined;
  threshold?: number;
  className?: string;
}) {
  const f = useFmt();
  const t = useTranslations("portal.common");
  const low = threshold !== undefined && value !== null && value !== undefined && value < threshold;
  return (
    <span className={cn("tabular inline-flex items-center gap-1", low && "font-medium text-destructive", className)}>
      {low && <CircleAlert className="size-3.5" aria-hidden />}
      {f.pct(value)}
      {low && <span className="sr-only">({t("below_threshold")})</span>}
    </span>
  );
}

export function RiskBadges({ reasons, className }: { reasons: RiskReason[]; className?: string }) {
  const t = useTranslations("portal.risk");
  if (!reasons.length) return null;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {reasons.map((r) => (
        <span
          key={r}
          className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning"
        >
          <AlertTriangle className="size-3" aria-hidden />
          {t(r)}
        </span>
      ))}
    </span>
  );
}

/** Change vs the previous period. `goodWhenUp=false` flips the tone for metrics where lower is better. */
export function DeltaBadge({
  current,
  previous,
  mode = "relative",
  goodWhenUp = true,
}: {
  current: number | null | undefined;
  previous: number | null | undefined;
  /** relative = % change, points = difference in percentage points */
  mode?: "relative" | "points";
  goodWhenUp?: boolean;
}) {
  const t = useTranslations("portal.common");
  const format = useFormatter();
  if (current === null || current === undefined || previous === null || previous === undefined) {
    return <span className="text-xs text-muted-foreground">{t("no_comparison")}</span>;
  }
  let diff: number;
  let label: string;
  if (mode === "points") {
    diff = current - previous;
    label = t("points", { value: format.number(Math.abs(diff), { maximumFractionDigits: 1 }) });
  } else {
    if (previous === 0) {
      if (current === 0) return <span className="text-xs text-muted-foreground">{t("no_change")}</span>;
      return <span className="text-xs text-muted-foreground">{t("new_this_period")}</span>;
    }
    diff = (current - previous) / previous;
    label = format.number(Math.abs(diff), { style: "percent", maximumFractionDigits: 0 });
  }
  const flat = Math.abs(diff) < (mode === "points" ? 0.05 : 0.005);
  const up = diff > 0;
  const good = flat ? null : up === goodWhenUp;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5 text-xs font-medium",
        good === null && "text-muted-foreground",
        good === true && "text-success",
        good === false && "text-destructive"
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{flat ? t("no_change") : up ? t("increase") : t("decrease")}</span>
      {flat ? t("no_change") : label}
      <span className="ml-1 font-normal text-muted-foreground">{t("vs_previous")}</span>
    </span>
  );
}

export function KpiTile({
  label,
  value,
  footer,
  icon: Icon,
  loading,
}: {
  label: string;
  value: React.ReactNode;
  footer?: React.ReactNode;
  icon?: LucideIcon;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5 bg-card p-4">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon && <Icon className="size-3.5" aria-hidden />}
        {label}
      </dt>
      <dd className="tabular text-2xl font-semibold text-foreground">
        {loading ? <Skeleton className="h-8 w-16" /> : value}
      </dd>
      {footer !== undefined && <dd className="min-h-4">{loading ? <Skeleton className="h-4 w-24" /> : footer}</dd>}
    </div>
  );
}

export function KpiGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4",
        className
      )}
    >
      {children}
    </dl>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("app");
  return (
    <StateView
      icon={CircleAlert}
      tone="danger"
      title={t("states.error_title")}
      description={t("states.error_body")}
      actions={
        <Button variant="outline" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      }
    />
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </div>
  );
}

/** Small section heading used inside dashboards. */
export function SectionTitle({
  id,
  children,
  action,
  description,
}: {
  id?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 id={id} className="text-base font-semibold text-foreground">
          {children}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
