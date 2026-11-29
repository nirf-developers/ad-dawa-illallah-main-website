"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  ClipboardList,
  FilePenLine,
  Megaphone,
  School,
  Search,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useAuthStore } from "@/store/auth-store";
import { hasAnyPermission } from "@/lib/navigation/app-nav";
import { useTeachingOverview } from "@/lib/queries/analytics";
import type { TeachingOffering } from "@/lib/api/analytics";
import { cn } from "@/lib/utils";
import { KpiGrid, KpiTile, LoadError, RateValue, useFmt } from "./shared";

const ATTENDANCE_WATCH = 75;

type QuickLink = { key: string; href: (id: number) => string; icon: LucideIcon; anyOf?: string[] };

const QUICK_LINKS: QuickLink[] = [
  { key: "roster", href: (id) => `/teaching/${id}`, icon: Users },
  { key: "attendance", href: (id) => `/attendance?offering=${id}`, icon: ClipboardCheck, anyOf: ["ATTENDANCE_MANAGE", "COURSES_MANAGE"] },
  { key: "grading", href: (id) => `/grading?offering=${id}`, icon: CheckCheck, anyOf: ["ASSIGNMENTS_GRADE", "EXAMS_GRADE", "COURSES_MANAGE"] },
  { key: "exam_builder", href: (id) => `/exam-builder?offering=${id}`, icon: FilePenLine, anyOf: ["EXAM_MANAGE"] },
  { key: "gradebook", href: (id) => `/gradebook?offering=${id}`, icon: ClipboardList, anyOf: ["ASSIGNMENTS_GRADE", "EXAMS_GRADE", "COURSES_MANAGE"] },
  { key: "announcements", href: (id) => `/announcements?offering=${id}`, icon: Megaphone, anyOf: ["ANNOUNCEMENTS_MANAGE"] },
];

export function StatusBadge({ status }: { status: string }) {
  const t = useTranslations("portal.status");
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "running" && "border-transparent bg-success-soft text-success",
        status === "draft" && "border-transparent bg-muted text-muted-foreground",
        status === "completed" && "border-transparent bg-info-soft text-info"
      )}
    >
      {t.has(status) ? t(status) : status}
    </Badge>
  );
}

function OfferingCard({ o }: { o: TeachingOffering }) {
  const t = useTranslations("portal.teaching");
  const f = useFmt();
  const user = useAuthStore((s) => s.user);
  const links = QUICK_LINKS.filter((l) => !l.anyOf || hasAnyPermission(user, l.anyOf));
  const s = o.next_session;
  const isToday = s && s.session_date === new Date().toLocaleDateString("en-CA");

  return (
    <article
      aria-labelledby={`offering-${o.id}`}
      className="flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary/30"
    >
      <header className="flex items-start justify-between gap-3 p-4 pb-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {o.course_code}
            {o.section_code ? ` · ${o.section_code}` : ""}
            {o.term ? ` · ${o.term}` : ""}
          </p>
          <h2 id={`offering-${o.id}`} className="mt-0.5 truncate text-base font-semibold text-foreground">
            <Link href={`/teaching/${o.id}`} className="hover:underline focus-visible:underline">
              {o.course_title}
            </Link>
          </h2>
        </div>
        <StatusBadge status={o.status} />
      </header>

      <dl className="grid grid-cols-4 gap-px border-y bg-border text-center">
        {[
          { label: t("students"), value: f.num(o.student_count) },
          { label: t("attendance"), value: <RateValue value={o.attendance_rate} threshold={ATTENDANCE_WATCH} /> },
          { label: t("avg_score"), value: f.pct(o.avg_score) },
          {
            label: t("to_grade"),
            value: (
              <span className={cn(o.pending_grading > 0 && "text-warning")}>{f.num(o.pending_grading)}</span>
            ),
          },
        ].map((k) => (
          <div key={k.label} className="bg-card px-2 py-3">
            <dt className="truncate text-[0.7rem] font-medium text-muted-foreground">{k.label}</dt>
            <dd className="tabular mt-0.5 text-base font-semibold">{k.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex-1 space-y-3 p-4 text-sm">
        <div className="flex items-start gap-2">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          {s ? (
            <p>
              <span className="font-medium text-foreground">
                {isToday ? t("today") : f.date(s.session_date)}
                {s.start_time ? ` · ${f.time(s.start_time)}` : ""}
              </span>
              {s.topic ? <span className="text-muted-foreground"> — {s.topic}</span> : null}
            </p>
          ) : (
            <p className="text-muted-foreground">{t("no_upcoming_session")}</p>
          )}
        </div>
        {o.upcoming_deadlines.length > 0 && (
          <div>
            <h3 className="mb-1 text-xs font-medium text-muted-foreground">{t("upcoming_deadlines")}</h3>
            <ul className="space-y-1">
              {o.upcoming_deadlines.map((d) => (
                <li key={`${d.type}-${d.id}`} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    <span className="sr-only">{t(`deadline_${d.type}`)}: </span>
                    {d.title}
                  </span>
                  <span className="tabular shrink-0 text-xs text-muted-foreground">{f.relative(d.due_at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <nav aria-label={t("quick_links_for", { course: o.course_code })} className="border-t px-2 py-2">
        <ul className="flex flex-wrap gap-1">
          {links.map((l) => (
            <li key={l.key}>
              <Link
                href={l.href(o.id)}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
              >
                <l.icon className="size-3.5" aria-hidden />
                {t(`link_${l.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </article>
  );
}

export function TeachingPortal() {
  const t = useTranslations("portal.teaching");
  const f = useFmt();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [query, setQuery] = useState("");
  const { data, isPending, isError, refetch } = useTeachingOverview(scope === "all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!data) return [];
    if (!q) return data.results;
    return data.results.filter((o) => `${o.course_code} ${o.course_title} ${o.section_code ?? ""} ${o.term ?? ""}`.toLowerCase().includes(q));
  }, [data, query]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          data?.can_view_all ? (
            <ToggleGroup
              type="single"
              variant="outline"
              value={scope}
              onValueChange={(v) => v && setScope(v as "mine" | "all")}
              aria-label={t("scope_label")}
            >
              <ToggleGroupItem value="mine" className="px-3">{t("scope_mine")}</ToggleGroupItem>
              <ToggleGroupItem value="all" className="px-3">{t("scope_all")}</ToggleGroupItem>
            </ToggleGroup>
          ) : null
        }
      />

      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : (
        <>
          <KpiGrid>
            <KpiTile label={t("kpi_offerings")} value={f.num(data?.totals.offerings)} loading={isPending} />
            <KpiTile label={t("kpi_students")} value={f.num(data?.totals.students)} loading={isPending} />
            <KpiTile label={t("kpi_to_grade")} value={f.num(data?.totals.pending_grading)} loading={isPending} />
            <KpiTile label={t("kpi_classes_today")} value={f.num(data?.totals.sessions_today)} loading={isPending} />
          </KpiGrid>

          {isPending ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-72 rounded-lg" />
              ))}
            </div>
          ) : data.results.length === 0 ? (
            <StateView icon={School} title={t("empty_title")} description={t("empty_body")} />
          ) : (
            <section aria-label={t("offerings_label")} className="space-y-4">
              {data.results.length > 6 && (
                <div className="relative max-w-sm">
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
              )}
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">{t("no_match")}</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((o) => (
                    <OfferingCard key={o.id} o={o} />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
