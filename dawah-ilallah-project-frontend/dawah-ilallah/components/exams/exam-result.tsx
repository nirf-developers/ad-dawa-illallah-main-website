"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, FileText, Hourglass, XCircle } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { cn } from "@/lib/utils";
import { fileDownloadUrl } from "@/lib/api/uploads";
import type { AnswerRow, KeyedQuestion } from "@/lib/api/exams";
import { useMyResult } from "@/lib/queries/exams";
import { TonePill, marksText, toNumber, useDateText } from "./shared";

export function ExamResult({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const [attemptId, setAttemptId] = useState<number | undefined>();
  const { data, isLoading, isError, error, refetch } = useMyResult(examId, attemptId);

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
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (isError || !data) {
    const notSubmitted = (error as { response?: { status?: number } } | null)?.response?.status === 404;
    return (
      <StateView
        icon={notSubmitted ? FileText : AlertTriangle}
        tone={notSubmitted ? "neutral" : "danger"}
        title={notSubmitted ? t("result.none_title") : t("common.load_error_title")}
        description={notSubmitted ? t("result.none_body") : t("common.load_error_body")}
        actions={
          notSubmitted ? (
            <Button asChild>
              <Link href={`/exams/${examId}`}>{t("result.go_to_exam")}</Link>
            </Button>
          ) : (
            <Button onClick={() => refetch()}>{t("common.retry")}</Button>
          )
        }
      />
    );
  }

  const answerByQ = new Map<number, AnswerRow>(data.answers.map((a) => [a.question, a]));
  const total = toNumber(data.max_score) || toNumber(data.exam.total_marks);
  const score = toNumber(data.score);
  const percent = total ? Math.round((score / total) * 1000) / 10 : 0;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      {back}
      <PageHeader
        title={data.exam.title}
        description={`${data.exam.course_title} · ${t("intro.attempt_n", { n: data.attempt_number })}`}
        actions={
          data.attempts.length > 1 ? (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">{t("result.attempt")}</span>
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={data.id}
                onChange={(e) => setAttemptId(Number(e.target.value))}
              >
                {data.attempts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t("intro.attempt_n", { n: a.attempt_number })}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />

      {data.result_visible && data.score !== null ? (
        <section
          aria-label={t("result.summary")}
          className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-[auto_1fr] sm:items-center"
        >
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-semibold tabular-nums tracking-tight">{marksText(data.score)}</span>
            <span className="text-lg text-muted-foreground tabular-nums">/ {marksText(data.max_score)}</span>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium tabular-nums">{d.number(percent, { maximumFractionDigits: 1 })}%</span>
              {data.passed === true ? (
                <TonePill tone="success">
                  <CheckCircle2 aria-hidden /> {t("result.passed")}
                </TonePill>
              ) : data.passed === false ? (
                <TonePill tone="danger">
                  <XCircle aria-hidden /> {t("result.failed")}
                </TonePill>
              ) : null}
              {data.exam.pass_marks ? (
                <span className="text-xs text-muted-foreground">
                  {t("result.pass_mark", { marks: marksText(data.exam.pass_marks) })}
                </span>
              ) : null}
            </div>
            <Progress value={percent} aria-label={t("result.percent")} />
            {data.submitted_at ? (
              <p className="text-xs text-muted-foreground">
                {t("result.submitted_on", { date: d.dateTime(data.submitted_at) })}
                {data.auto_submitted ? ` · ${t("intro.auto_submitted")}` : ""}
              </p>
            ) : null}
          </div>
        </section>
      ) : (
        <StateView
          icon={data.status === "graded" ? Clock : Hourglass}
          title={data.status === "graded" ? t("result.held_title") : t("result.pending_title")}
          description={
            data.status === "graded"
              ? data.exam.results_visibility === "after_close"
                ? t("result.held_after_close")
                : t("result.held_manual")
              : t("result.pending_body")
          }
          className="rounded-xl border bg-card py-10 md:py-10"
        />
      )}

      {data.feedback ? (
        <section className="rounded-lg border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("result.feedback")}</h2>
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{data.feedback}</p>
        </section>
      ) : null}

      {data.result_visible && data.questions.length ? (
        <section className="space-y-3" aria-label={t("result.review")}>
          <h2 className="text-base font-semibold">{t("result.review")}</h2>
          {!data.exam.show_correct_answers ? (
            <p className="text-sm text-muted-foreground">{t("result.keys_hidden")}</p>
          ) : null}
          <ol className="space-y-3">
            {data.questions.map((q, i) => (
              <ReviewItem
                key={q.id}
                index={i + 1}
                question={q}
                answer={answerByQ.get(q.id)}
                showKey={data.exam.show_correct_answers}
              />
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

function ReviewItem({
  index,
  question: q,
  answer,
  showKey,
}: {
  index: number;
  question: KeyedQuestion;
  answer?: AnswerRow;
  showKey: boolean;
}) {
  const t = useTranslations("exams");
  const awarded = answer?.marks_awarded;
  const full = awarded !== null && awarded !== undefined && toNumber(awarded) >= toNumber(q.marks);
  const none = awarded !== null && awarded !== undefined && toNumber(awarded) <= 0;
  const selected = new Set(answer?.selected_options ?? []);
  const isChoice = ["mcq", "checkbox", "dropdown", "true_false"].includes(q.type);

  return (
    <li className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="whitespace-pre-wrap text-sm font-medium leading-relaxed">
          <span className="me-2 tabular-nums text-muted-foreground">{index}.</span>
          {q.prompt}
        </h3>
        <TonePill tone={awarded === null || awarded === undefined ? "neutral" : full ? "success" : none ? "danger" : "warning"} className="tabular-nums">
          {awarded === null || awarded === undefined
            ? t("result.not_graded")
            : `${marksText(awarded)} / ${marksText(q.marks)}`}
        </TonePill>
      </div>

      {isChoice ? (
        <ul className="space-y-1.5">
          {q.options.map((o) => {
            const chosen = selected.has(o.id);
            const correct = showKey && o.is_correct;
            return (
              <li
                key={o.id}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-3 py-2 text-sm",
                  correct && "border-success/40 bg-success-soft",
                  chosen && !correct && showKey && "border-destructive/40 bg-destructive-soft",
                  chosen && !showKey && "border-primary bg-accent"
                )}
              >
                <span className="min-w-0 flex-1 break-words">{o.text}</span>
                {chosen ? <span className="text-xs font-medium text-muted-foreground">{t("result.your_answer")}</span> : null}
                {correct ? (
                  <span className="flex items-center gap-1 text-xs font-medium text-success">
                    <CheckCircle2 className="size-3.5" aria-hidden /> {t("result.correct")}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : q.type === "scale" ? (
        <p className="text-sm">
          <span className="text-muted-foreground">{t("result.your_answer")}: </span>
          {answer?.scale_value ?? t("result.no_answer")}
        </p>
      ) : q.type === "file" ? (
        answer?.attachments?.length ? (
          <ul className="space-y-1">
            {answer.attachments.map((f) => (
              <li key={f.id}>
                <a
                  href={fileDownloadUrl(f.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
                >
                  <FileText className="size-4" aria-hidden /> {f.name}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("result.no_answer")}</p>
        )
      ) : (
        <div className="space-y-2">
          <div className="rounded-md bg-muted/60 px-3 py-2 text-sm">
            {answer?.text_answer ? (
              <p className="whitespace-pre-wrap">{answer.text_answer}</p>
            ) : (
              <p className="text-muted-foreground">{t("result.no_answer")}</p>
            )}
          </div>
          {showKey && q.accepted_answers?.length ? (
            <p className="text-sm text-success">
              {t("result.accepted")}: {q.accepted_answers.join(" / ")}
            </p>
          ) : null}
        </div>
      )}

      {answer?.feedback ? (
        <p className="rounded-md bg-info-soft px-3 py-2 text-sm text-info">
          <span className="font-medium">{t("result.instructor_feedback")}: </span>
          {answer.feedback}
        </p>
      ) : null}
      {showKey && q.explanation ? (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{t("result.explanation")}: </span>
          {q.explanation}
        </p>
      ) : null}
    </li>
  );
}
