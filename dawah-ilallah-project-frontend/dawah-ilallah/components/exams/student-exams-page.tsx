"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, CalendarClock, ClipboardCheck, Clock, FileQuestion, RotateCw, Timer } from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Forbidden } from "@/components/auth/forbidden";
import { useAuthStore } from "@/store/auth-store";
import { hasAnyPermission, isLearner } from "@/lib/navigation/app-nav";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useMyExams } from "@/lib/queries/exams";
import type { StudentExam } from "@/lib/api/exams";
import { CountdownText, StudentStatePill, marksText, useDateText } from "./shared";

function ExamCard({ exam }: { exam: StudentExam }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const live = exam.state === "open" || exam.state === "in_progress";

  const action =
    exam.state === "in_progress" ? (
      <Button asChild size="sm">
        <Link href={`/exams/${exam.id}/take`}>
          <RotateCw aria-hidden /> {t("student.resume")}
        </Link>
      </Button>
    ) : exam.state === "open" ? (
      <Button asChild size="sm">
        <Link href={`/exams/${exam.id}`}>{t("student.view_start")}</Link>
      </Button>
    ) : exam.latest_attempt ? (
      <Button asChild size="sm" variant="outline">
        <Link href={exam.state === "graded" ? `/exams/${exam.id}/result` : `/exams/${exam.id}`}>
          {exam.state === "graded" ? t("student.view_result") : t("student.details")}
        </Link>
      </Button>
    ) : (
      <Button asChild size="sm" variant="outline">
        <Link href={`/exams/${exam.id}`}>{t("student.details")}</Link>
      </Button>
    );

  return (
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/exams/${exam.id}`} className="truncate font-medium text-foreground hover:underline">
            {exam.title}
          </Link>
          <StudentStatePill state={exam.state} />
        </div>
        <p className="text-sm text-muted-foreground">{exam.course_title}</p>
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {exam.duration_minutes ? (
            <div className="flex items-center gap-1">
              <Timer className="size-3.5" aria-hidden />
              <dt className="sr-only">{t("fields.duration")}</dt>
              <dd>{t("student.minutes", { count: exam.duration_minutes })}</dd>
            </div>
          ) : null}
          <div className="flex items-center gap-1">
            <ClipboardCheck className="size-3.5" aria-hidden />
            <dt className="sr-only">{t("fields.total_marks")}</dt>
            <dd>{t("student.marks_total", { marks: marksText(exam.total_marks) })}</dd>
          </div>
          {exam.state === "upcoming" && exam.opens_at ? (
            <div className="flex items-center gap-1">
              <CalendarClock className="size-3.5" aria-hidden />
              <dt className="sr-only">{t("fields.opens_at")}</dt>
              <dd>{d.dateTime(exam.opens_at)}</dd>
            </div>
          ) : null}
          {exam.closes_at && exam.state !== "upcoming" ? (
            <div className="flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              <dt className="sr-only">{t("fields.closes_at")}</dt>
              <dd>{t("student.closes_on", { date: d.dateTime(exam.closes_at) })}</dd>
            </div>
          ) : null}
          {exam.result_visible && exam.score !== null ? (
            <div className="font-medium text-foreground">
              {t("student.score_of", { score: marksText(exam.score), total: marksText(exam.max_score) })}
            </div>
          ) : null}
        </dl>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
        {exam.state === "upcoming" && exam.opens_at ? (
          <p className="text-xs text-muted-foreground">
            {t("student.opens_in")} <CountdownText target={exam.opens_at} serverNow={exam.server_now} />
          </p>
        ) : live && exam.closes_at ? (
          <p className="text-xs text-muted-foreground">
            {t("student.closes_in")} <CountdownText target={exam.closes_at} serverNow={exam.server_now} />
          </p>
        ) : null}
        {action}
      </div>
    </li>
  );
}

function Group({ title, exams, empty }: { title: string; exams: StudentExam[]; empty: string }) {
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        {title}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
          {exams.length}
        </span>
      </h2>
      {exams.length ? (
        <ul className="space-y-2">
          {exams.map((e) => (
            <ExamCard key={e.id} exam={e} />
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

export function StudentExamsPage() {
  const t = useTranslations("exams");
  const user = useAuthStore((st) => st.user);
  const authLoading = useAuthStore((st) => st.loading);
  const learner = isLearner(user);
  // Staff manage exams in the builder; this page lists a student's own exams.
  const staffAuthor = !learner && hasAnyPermission(user, ["EXAM_MANAGE", "EXAMS_GRADE"]);
  const router = useRouter();
  useEffect(() => {
    if (staffAuthor) router.replace("/exam-builder");
  }, [staffAuthor, router]);
  const { data, isLoading, isError, refetch } = useMyExams(learner);

  const groups = useMemo(() => {
    const exams = data ?? [];
    const byClose = (a: StudentExam, b: StudentExam) =>
      (a.closes_at ? Date.parse(a.closes_at) : Infinity) - (b.closes_at ? Date.parse(b.closes_at) : Infinity);
    return {
      now: exams.filter((e) => e.state === "open" || e.state === "in_progress").sort(byClose),
      upcoming: exams
        .filter((e) => e.state === "upcoming")
        .sort((a, b) => (a.opens_at ? Date.parse(a.opens_at) : 0) - (b.opens_at ? Date.parse(b.opens_at) : 0)),
      done: exams.filter((e) => ["graded", "submitted", "missed", "closed"].includes(e.state)),
    };
  }, [data]);

  if (!authLoading && user && !learner && !staffAuthor) return <Forbidden />;
  if (authLoading || !user || staffAuthor) return null;
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 p-4 md:p-8">
      <PageHeader title={t("student.title")} description={t("student.subtitle")} />
      {isLoading ? (
        <div className="space-y-3" aria-busy>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : isError ? (
        <StateView
          icon={AlertTriangle}
          tone="danger"
          title={t("common.load_error_title")}
          description={t("common.load_error_body")}
          actions={<Button onClick={() => refetch()}>{t("common.retry")}</Button>}
        />
      ) : (data ?? []).length === 0 ? (
        <StateView icon={FileQuestion} title={t("student.empty_title")} description={t("student.empty_body")} />
      ) : (
        <div className="space-y-8">
          <Group title={t("student.group_open")} exams={groups.now} empty={t("student.empty_open")} />
          <Group title={t("student.group_upcoming")} exams={groups.upcoming} empty={t("student.empty_upcoming")} />
          <Group title={t("student.group_done")} exams={groups.done} empty={t("student.empty_done")} />
        </div>
      )}
    </div>
  );
}
