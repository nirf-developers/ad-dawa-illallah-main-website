"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, FileQuestion, Play } from "lucide-react";
import { toast } from "sonner";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { apiErrorMessage, startExam } from "@/lib/api/exams";
import { examKeys, useMyExam } from "@/lib/queries/exams";
import { CountdownText, StudentStatePill, marksText, useDateText } from "./shared";

export function ExamIntro({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: exam, isLoading, isError, error, refetch } = useMyExam(examId);
  const [starting, setStarting] = useState(false);

  const start = useMutation({
    mutationFn: () => startExam(examId),
    onMutate: () => setStarting(true),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: examKeys.mine });
      router.push(`/exams/${examId}/take`);
    },
    onError: (e) => {
      setStarting(false);
      toast.error(apiErrorMessage(e, t("intro.start_failed")));
      refetch();
    },
  });

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
      <Link href="/exams">
        <ArrowLeft aria-hidden className="rtl:rotate-180" /> {t("intro.back")}
      </Link>
    </Button>
  );

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-8" aria-busy>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError || !exam) {
    const notFound = (error as { response?: { status?: number } } | null)?.response?.status === 404;
    return (
      <StateView
        icon={notFound ? FileQuestion : AlertTriangle}
        tone={notFound ? "neutral" : "danger"}
        title={notFound ? t("intro.not_found_title") : t("common.load_error_title")}
        description={notFound ? t("intro.not_found_body") : t("common.load_error_body")}
        actions={
          <Button asChild variant="outline">
            <Link href="/exams">{t("intro.back")}</Link>
          </Button>
        }
      />
    );
  }

  const canStart = exam.state === "open";
  const inProgress = exam.state === "in_progress";

  const facts: { label: string; value: React.ReactNode }[] = [
    { label: t("fields.course"), value: exam.course_title },
    {
      label: t("fields.duration"),
      value: exam.duration_minutes ? t("student.minutes", { count: exam.duration_minutes }) : t("intro.untimed"),
    },
    { label: t("fields.questions"), value: exam.question_count ?? "-" },
    { label: t("fields.total_marks"), value: marksText(exam.total_marks) },
    { label: t("fields.pass_marks"), value: exam.pass_marks ? marksText(exam.pass_marks) : t("intro.none") },
    {
      label: t("fields.attempts"),
      value: t("intro.attempts_value", { used: exam.attempts_used, max: exam.max_attempts }),
    },
    { label: t("fields.opens_at"), value: exam.opens_at ? d.dateTime(exam.opens_at) : t("intro.anytime") },
    { label: t("fields.closes_at"), value: exam.closes_at ? d.dateTime(exam.closes_at) : t("intro.no_close") },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      {back}
      <PageHeader
        title={exam.title}
        description={exam.description || undefined}
        actions={<StudentStatePill state={exam.state} />}
      />

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="bg-card p-3">
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="mt-0.5 text-sm font-medium tabular-nums text-foreground">{f.value}</dd>
          </div>
        ))}
      </dl>

      {exam.instructions ? (
        <section className="space-y-2 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("intro.instructions")}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{exam.instructions}</p>
        </section>
      ) : null}

      <section className="space-y-2 rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">{t("intro.before_you_begin")}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm text-muted-foreground">
          {exam.duration_minutes ? <li>{t("intro.rule_timer", { count: exam.duration_minutes })}</li> : null}
          <li>{t("intro.rule_autosave")}</li>
          <li>{t("intro.rule_submit")}</li>
          <li>{t("intro.rule_connection")}</li>
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        {canStart || inProgress ? (
          <Button size="lg" onClick={() => start.mutate()} disabled={starting}>
            <Play aria-hidden />
            {inProgress ? t("student.resume") : exam.attempts_used > 0 ? t("intro.start_again") : t("intro.start")}
          </Button>
        ) : null}
        {exam.latest_attempt && exam.state === "graded" ? (
          <Button asChild variant="outline" size="lg">
            <Link href={`/exams/${exam.id}/result`}>{t("student.view_result")}</Link>
          </Button>
        ) : null}
        {exam.state === "upcoming" && exam.opens_at ? (
          <p className="text-sm text-muted-foreground">
            {t("student.opens_in")} <CountdownText target={exam.opens_at} serverNow={exam.server_now} />
          </p>
        ) : null}
        {exam.state === "submitted" ? <p className="text-sm text-muted-foreground">{t("intro.submitted_note")}</p> : null}
        {exam.state === "missed" ? <p className="text-sm text-destructive">{t("intro.missed_note")}</p> : null}
        {exam.state === "closed" && !exam.latest_attempt ? (
          <p className="text-sm text-muted-foreground">{t("intro.closed_note")}</p>
        ) : null}
      </div>

      {exam.attempts.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">{t("intro.your_attempts")}</h2>
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {exam.attempts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span className="font-medium">{t("intro.attempt_n", { n: a.attempt_number })}</span>
                <span className="text-muted-foreground">
                  {a.status === "in_progress"
                    ? t("attempt.in_progress")
                    : a.submitted_at
                      ? d.dateTime(a.submitted_at)
                      : "-"}
                  {a.auto_submitted ? ` · ${t("intro.auto_submitted")}` : ""}
                </span>
                <span className="tabular-nums">
                  {a.score !== null ? `${marksText(a.score)} / ${marksText(a.max_score)}` : t("intro.score_hidden")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
