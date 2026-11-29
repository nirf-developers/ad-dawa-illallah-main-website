"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDistanceToNowStrict } from "date-fns";
import { bn, enUS } from "date-fns/locale";
import {
  ArrowRight, BookOpenText, CheckCircle2, CircleAlert, ClipboardCheck, Flame, NotebookPen, RotateCcw, Timer,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import { AnnouncementsWidget } from "@/components/engagement/announcements-widget";
import UpcomingSessionCard from "@/components/student/dashboard/upcoming-session-card";
import CourseSchedule from "@/components/student/dashboard/course-schedule";
import { useContinueLearning, useLearnerDueSoon, useLearningStats, useRecentGrades } from "@/lib/queries/learning";
import { cn } from "@/lib/utils";

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 className="text-base font-semibold text-foreground">{children}</h2>
      {action}
    </div>
  );
}

function ContinueLearning() {
  const t = useTranslations("app.home");
  const tl = useTranslations("learning.home");
  const tc = useTranslations("app.common");
  const ts = useTranslations("app.states");
  const { data: items, isPending, isError, refetch } = useContinueLearning();

  if (isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Skeleton key={i} className="h-36 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft p-4 text-sm"
      >
        <span className="flex items-center gap-2 text-foreground">
          <CircleAlert className="size-4 text-destructive" aria-hidden />
          {ts("error_title")}
        </span>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          <RotateCcw aria-hidden />
          {tc("retry")}
        </Button>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed bg-card">
        <StateView
          className="py-10 md:py-12"
          icon={BookOpenText}
          title={t("no_courses_title")}
          description={t("no_courses_body")}
          actions={
            <Button variant="outline" asChild>
              <Link href="/course">{t("browse_courses")}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {items.map((item) => {
        const lessonQuery = item.next_lesson ? `&lesson=${item.next_lesson.id}` : "";
        const finished = item.total_lessons > 0 && item.percent === 100;
        return (
          <li key={item.enrollment}>
            <Link
              href={`/course-content?courseId=${item.course.id}${lessonQuery}`}
              className="group flex h-full flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <div className="min-w-0">
                <p className="font-mono text-xs text-muted-foreground">{item.course.code}</p>
                <h3 className="line-clamp-2 font-semibold leading-snug text-foreground">{item.course.title}</h3>
              </div>
              <div>
                <div className="mb-1.5 flex items-baseline justify-between text-xs">
                  <span className="text-muted-foreground">
                    {tl("lessons_done", { done: item.completed_lessons, total: item.total_lessons })}
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">{item.percent}%</span>
                </div>
                <Progress value={item.percent} aria-label={tl("course_progress")} className="h-1.5" />
              </div>
              <p className="mt-auto flex items-center justify-between gap-2 text-sm font-medium text-primary">
                <span className="truncate">
                  {finished
                    ? tl("review_course")
                    : item.next_lesson
                      ? tl("up_next", { title: item.next_lesson.title })
                      : t("continue")}
                </span>
                <ArrowRight className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function StatsStrip() {
  const tl = useTranslations("learning.home");
  const { data } = useLearningStats();
  if (!data) return null;
  const minutes = Math.round(data.week_seconds / 60);
  const time =
    minutes >= 60 ? tl("hours_minutes", { h: Math.floor(minutes / 60), m: minutes % 60 }) : tl("minutes", { m: minutes });
  return (
    <dl className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border bg-card p-3">
        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Timer className="size-3.5" aria-hidden />
          {tl("time_this_week")}
        </dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{time}</dd>
      </div>
      <div className="rounded-lg border bg-card p-3">
        <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Flame className="size-3.5" aria-hidden />
          {tl("streak")}
        </dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">{tl("days", { n: data.streak_days })}</dd>
      </div>
    </dl>
  );
}

function RecentGrades() {
  const tl = useTranslations("learning.home");
  const { data, isPending } = useRecentGrades();
  return (
    <section aria-labelledby="grades-title">
      <SectionTitle
        action={
          <Link href="/results" className="text-sm font-medium text-primary hover:underline">
            {tl("all_results")}
          </Link>
        }
      >
        <span id="grades-title">{tl("recent_grades")}</span>
      </SectionTitle>
      <div className="rounded-lg border bg-card">
        {isPending ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : !data?.length ? (
          <p className="p-4 text-sm text-muted-foreground">{tl("no_grades")}</p>
        ) : (
          <ul className="divide-y">
            {data.map((g) => (
              <li key={g.key} className="flex items-start gap-3 p-4">
                <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{g.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{g.course}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                  {g.percent != null ? `${g.percent}%` : g.score != null ? `${g.score}/${g.maxMarks ?? ""}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function DueSoon() {
  const t = useTranslations("app.home");
  const locale = useLocale();
  const dfLocale = locale === "bn" ? bn : enUS;
  const { data, isPending } = useLearnerDueSoon();

  return (
    <section aria-labelledby="due-soon-title">
      <SectionTitle
        action={
          <Link href="/assignments" className="text-sm font-medium text-primary hover:underline">
            {t("view_all")}
          </Link>
        }
      >
        <span id="due-soon-title">{t("due_soon")}</span>
      </SectionTitle>
      <div className="rounded-lg border bg-card">
        {isPending ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : !data?.length ? (
          <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <CheckCircle2 className="size-4 text-success" aria-hidden />
            {t("no_due")}
          </p>
        ) : (
          <ul className="divide-y">
            {data.map((item) => (
              <li key={item.key}>
                <Link href={item.href} className="flex items-start gap-3 p-4 transition-colors hover:bg-accent/40">
                  <NotebookPen className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                    <p className={cn("mt-0.5 text-xs", item.overdue ? "text-destructive" : "text-muted-foreground")}>
                      <time dateTime={item.dueAt.toISOString()}>
                        {item.overdue
                          ? t("overdue")
                          : t("due_in", {
                              when: formatDistanceToNowStrict(item.dueAt, { addSuffix: true, locale: dfLocale }),
                            })}
                      </time>
                    </p>
                  </div>
                  {item.submitted ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                      <CheckCircle2 className="size-3" aria-hidden />
                      {t("submitted")}
                    </span>
                  ) : item.overdue ? (
                    <CircleAlert className="size-4 shrink-0 text-destructive" aria-label={t("overdue")} />
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function LearnerHome() {
  const t = useTranslations("app.home");
  const tl = useTranslations("learning.home");

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        <StatsStrip />

        <section aria-labelledby="courses-title">
          <SectionTitle>
            <span id="courses-title">{tl("continue_learning")}</span>
          </SectionTitle>
          <ContinueLearning />
        </section>

        <section aria-labelledby="next-class-title">
          <SectionTitle>
            <span id="next-class-title">{t("next_session")}</span>
          </SectionTitle>
          <UpcomingSessionCard />
        </section>

        <section aria-labelledby="week-title">
          <SectionTitle>
            <span id="week-title">{t("weekly_schedule")}</span>
          </SectionTitle>
          <CourseSchedule />
        </section>
      </div>

      <aside className="space-y-8">
        <DueSoon />
        <RecentGrades />
        <section aria-labelledby="ann-title">
          <SectionTitle>
            <span id="ann-title">{tl("announcements")}</span>
          </SectionTitle>
          <AnnouncementsWidget limit={3} />
        </section>
      </aside>
    </div>
  );
}
