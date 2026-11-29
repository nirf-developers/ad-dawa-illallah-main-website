"use client";

import { useTranslations } from "next-intl";
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  GraduationCap,
  type LucideIcon,
  CheckCheck,
  Hourglass,
  Newspaper,
  UserCheck,
  Users,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth-store";
import { hasAnyPermission } from "@/lib/navigation/app-nav";
import { useStaffSummary } from "@/lib/queries/dashboard";
import { useAnalyticsOverview, useGradingQueue, useTeachingOverview } from "@/lib/queries/analytics";
import { useFmt } from "@/components/portal/shared";
import { cn } from "@/lib/utils";

type Fact = { label: string; value: React.ReactNode; href: string; hint?: string };

function FactRow({ facts, loading }: { facts: Fact[]; loading: boolean }) {
  if (!facts.length) return null;
  return (
    // 1px gaps over a border-coloured background draw the dividers.
    <dl
      className={cn(
        "grid gap-px overflow-hidden rounded-lg border bg-border",
        facts.length === 1 && "grid-cols-1",
        facts.length === 2 && "grid-cols-2",
        facts.length === 3 && "grid-cols-1 sm:grid-cols-3",
        facts.length >= 4 && "grid-cols-2 lg:grid-cols-4"
      )}
    >
      {facts.map((f) => (
        <Link
          key={f.label}
          href={f.href}
          className="group flex flex-col gap-1 bg-card p-4 transition-colors hover:bg-accent focus-visible:bg-accent"
        >
          <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
          <dd className="tabular text-xl font-semibold text-foreground">
            {loading ? <Skeleton className="h-7 w-12" /> : f.value}
          </dd>
        </Link>
      ))}
    </dl>
  );
}

const PORTAL_ACTIONS = new Set(["action_grading", "action_requests"]);

function TodaySection({ canTeach }: { canTeach: boolean }) {
  const t = useTranslations("portal.home");
  const f = useFmt();
  const { data, isPending } = useTeachingOverview(false, canTeach);
  if (!canTeach) return null;
  const today = new Date().toLocaleDateString("en-CA");
  const classes = (data?.results ?? [])
    .filter((o) => o.next_session?.session_date === today)
    .sort((a, b) => (a.next_session?.start_time ?? "").localeCompare(b.next_session?.start_time ?? ""));

  return (
    <section aria-labelledby="today-title">
      <h2 id="today-title" className="mb-3 text-base font-semibold text-foreground">
        {t("today_title")}
      </h2>
      {isPending ? (
        <Skeleton className="h-16 w-full rounded-lg" />
      ) : classes.length === 0 ? (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {t("today_empty")}
        </p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((o) => (
            <li key={o.id}>
              <Link
                href={`/teaching/${o.id}`}
                className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-accent/60"
              >
                <CalendarClock className="size-4 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{o.course_title}</span>
                  <span className="tabular block truncate text-xs text-muted-foreground">
                    {o.next_session?.start_time ? f.time(o.next_session.start_time) : t("today_all_day")}
                    {o.next_session?.topic ? ` · ${o.next_session.topic}` : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type Action = { key: string; href: string; icon: LucideIcon; anyOf: string[] };

const ACTIONS: Action[] = [
  { key: "action_new_course", href: "/courses", icon: GraduationCap, anyOf: ["COURSES_MANAGE"] },
  { key: "action_enroll", href: "/enrollments", icon: UserCheck, anyOf: ["COURSES_MANAGE"] },
  { key: "action_routine", href: "/routine-planner", icon: CalendarClock, anyOf: ["COURSES_MANAGE"] },
  { key: "action_attendance", href: "/attendance", icon: ClipboardCheck, anyOf: ["COURSES_MANAGE", "ATTENDANCE_MANAGE"] },
  { key: "action_grading", href: "/grading", icon: CheckCheck, anyOf: ["ASSIGNMENTS_GRADE", "EXAMS_GRADE"] },
  { key: "action_requests", href: "/enrollment-requests", icon: Hourglass, anyOf: ["ENROLLMENT_REVIEW"] },
  { key: "action_users", href: "/user-management", icon: Users, anyOf: ["USER_MANAGEMENT"] },
  { key: "action_news", href: "/news-management", icon: Newspaper, anyOf: ["CONTENT_MANAGE"] },
];

export function StaffHome() {
  const t = useTranslations("app.home");
  const user = useAuthStore((s) => s.user);

  const perms = {
    courses: hasAnyPermission(user, ["COURSES_VIEW", "COURSES_MANAGE"]),
    offerings: hasAnyPermission(user, ["COURSES_OFFER"]),
    terms: hasAnyPermission(user, ["ACADEMIC_TERM_VIEW", "ACADEMIC_TERM_MANAGE"]),
  };
  const { data, isPending } = useStaffSummary(perms, Boolean(user));
  const tp = useTranslations("portal.home");

  const canGrade = hasAnyPermission(user, ["ASSIGNMENTS_GRADE", "EXAMS_GRADE", "COURSES_MANAGE"]);
  const canAnalytics = hasAnyPermission(user, ["ANALYTICS_VIEW"]);
  const canTeach = hasAnyPermission(user, ["COURSES_VIEW"]);
  const grading = useGradingQueue({ page_size: 1 }, Boolean(user) && canGrade);
  const overview = useAnalyticsOverview({ days: 30 }, Boolean(user) && canAnalytics);

  const facts: Fact[] = [];
  if (perms.courses) facts.push({ label: t("staff_courses"), value: data?.courses ?? "—", href: "/courses" });
  if (perms.offerings)
    facts.push({ label: t("staff_offerings"), value: data?.runningOfferings ?? "—", href: "/course-offerings" });
  if (perms.courses)
    facts.push({ label: t("staff_enrollments"), value: data?.pendingEnrollments ?? "—", href: "/enrollments" });
  if (perms.terms)
    facts.push({
      label: t("staff_terms"),
      value: <span className="text-base">{data?.currentTerm ?? t("no_current_term")}</span>,
      href: "/academic-terms",
    });

  if (canGrade)
    facts.push({
      label: tp("to_grade"),
      value: grading.isPending ? "—" : (grading.data?.counts.total ?? "—"),
      href: "/grading",
    });
  if (canAnalytics)
    facts.push({
      label: tp("pending_requests"),
      value: overview.isPending ? "—" : (overview.data?.kpis.pending_requests ?? "—"),
      href: "/enrollment-requests",
    });
  const factsLoading = isPending || (canGrade && grading.isPending) || (canAnalytics && overview.isPending);

  const actions = ACTIONS.filter((a) => hasAnyPermission(user, a.anyOf));

  return (
    <div className="space-y-8">
      <FactRow facts={facts} loading={factsLoading} />
      <TodaySection canTeach={canTeach} />

      {actions.length > 0 && (
        <section aria-labelledby="quick-actions-title">
          <h2 id="quick-actions-title" className="mb-3 text-base font-semibold text-foreground">
            {t("quick_actions")}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {actions.map((a) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  className="group flex items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/60"
                >
                  <a.icon className="size-4 text-primary" aria-hidden />
                  <span className="flex-1">{PORTAL_ACTIONS.has(a.key) ? tp(a.key) : t(a.key)}</span>
                  <ArrowRight
                    className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
