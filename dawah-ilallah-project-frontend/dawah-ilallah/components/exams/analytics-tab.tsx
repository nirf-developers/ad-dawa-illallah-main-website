"use client";

import { useTranslations } from "next-intl";
import { BarChart3 } from "lucide-react";

import { StateView } from "@/components/app-shell/state-view";
import { cn } from "@/lib/utils";
import type { QuestionAnalytics } from "@/lib/api/exams";
import { useExamAnalytics } from "@/lib/queries/exams";
import { marksText, useDateText } from "./shared";
import { LoadError } from "./staff-shared";

function Bar({ value, max, tone = "primary" }: { value: number; max: number; tone?: "primary" | "success" | "muted" }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div
        className={cn(
          "h-full rounded-full",
          tone === "success" ? "bg-success" : tone === "muted" ? "bg-muted-foreground/40" : "bg-primary"
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function AnalyticsTab({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const { data, isLoading, isError, refetch } = useExamAnalytics(examId);

  if (isLoading)
    return (
      <div className="grid gap-3 sm:grid-cols-4" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  if (isError || !data) return <LoadError onRetry={() => refetch()} />;

  const { counts, score, questions } = data;
  const pct = (v: number | null) => (v === null ? "-" : `${d.number(v, { maximumFractionDigits: 1 })}%`);

  if (counts.submitted + counts.graded === 0) {
    return (
      <StateView
        icon={BarChart3}
        title={t("analytics.empty_title")}
        description={t("analytics.empty_body")}
        className="rounded-xl border border-dashed py-12 md:py-12"
      />
    );
  }

  const stats: [string, string][] = [
    [t("analytics.average"), score.average === null ? "-" : `${marksText(score.average)} (${pct(score.average_percent)})`],
    [t("analytics.highest"), marksText(score.highest)],
    [t("analytics.lowest"), marksText(score.lowest)],
    [t("analytics.pass_rate"), pct(score.pass_rate)],
  ];
  const maxDist = Math.max(1, ...score.distribution.map((b) => b.count));

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg border bg-card px-4 py-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="an-part">
          <h2 id="an-part" className="text-base font-semibold">
            {t("analytics.participation")}
          </h2>
          <ul className="space-y-2 text-sm">
            {(
              [
                ["enrolled", counts.enrolled],
                ["not_started", counts.not_started],
                ["in_progress", counts.in_progress],
                ["submitted", counts.submitted],
                ["graded", counts.graded],
              ] as const
            ).map(([k, v]) => (
              <li key={k} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3">
                <span className="text-muted-foreground">{t(`analytics.${k}`)}</span>
                <Bar value={v} max={Math.max(1, counts.enrolled)} tone={k === "graded" ? "success" : k === "not_started" ? "muted" : "primary"} />
                <span className="text-end tabular-nums">{v}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-4" aria-labelledby="an-dist">
          <h2 id="an-dist" className="text-base font-semibold">
            {t("analytics.distribution")}
          </h2>
          {score.distribution.length ? (
            <ul className="space-y-2 text-sm">
              {score.distribution.map((b) => (
                <li key={b.range} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-3">
                  <span className="tabular-nums text-muted-foreground">{b.range}</span>
                  <Bar value={b.count} max={maxDist} />
                  <span className="text-end tabular-nums">{b.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("analytics.no_graded")}</p>
          )}
        </section>
      </div>

      <section className="space-y-3" aria-labelledby="an-q">
        <h2 id="an-q" className="text-base font-semibold">
          {t("analytics.per_question")}
        </h2>
        <ol className="space-y-2">
          {questions.map((q, i) => (
            <QuestionStat key={q.id} q={q} n={i + 1} />
          ))}
        </ol>
      </section>
    </div>
  );
}

function QuestionStat({ q, n }: { q: QuestionAnalytics; n: number }) {
  const t = useTranslations("exams");
  const maxOpt = Math.max(1, ...q.options.map((o) => o.count));
  const maxScale = Math.max(1, ...q.scale.map((s) => s.count));
  const hard = q.correct_pct !== null && q.correct_pct < 40;
  return (
    <li className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <p className="min-w-0 font-medium">
          <span className="me-1 tabular-nums text-muted-foreground">{n}.</span>
          {q.prompt || t("builder.untitled_question")}
        </p>
        <div className="flex shrink-0 flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums">
          <span>{t(`qtype.${q.type}`)}</span>
          <span>{t("analytics.responses_n", { count: q.responses })}</span>
          {q.correct_pct !== null ? (
            <span className={cn(hard && "font-medium text-destructive")}>
              {t("analytics.correct_pct", { pct: Math.round(q.correct_pct) })}
            </span>
          ) : null}
          {q.avg_marks !== null ? (
            <span>{t("analytics.avg_marks", { avg: marksText(q.avg_marks), marks: marksText(q.marks) })}</span>
          ) : null}
          {q.needs_review ? <span className="text-warning">{t("responses.pending_n", { count: q.needs_review })}</span> : null}
        </div>
      </div>
      {q.options.length ? (
        <ul className="space-y-1.5 text-sm">
          {q.options.map((o) => (
            <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_6rem_2.5rem] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_2.5rem]">
              <span className={cn("truncate", o.is_correct && "font-medium text-success")}>
                {o.text}
                {o.is_correct ? <span className="sr-only"> ({t("result.correct")})</span> : null}
              </span>
              <Bar value={o.count} max={maxOpt} tone={o.is_correct ? "success" : "muted"} />
              <span className="text-end tabular-nums">{o.count}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {q.scale.length ? (
        <ul className="flex items-end gap-1.5" aria-label={t("analytics.scale_spread")}>
          {q.scale.map((s) => (
            <li key={s.value} className="flex flex-1 flex-col items-center gap-1 text-xs tabular-nums">
              <span>{s.count}</span>
              <div className="w-full rounded-sm bg-primary" style={{ height: `${Math.max(4, (s.count / maxScale) * 48)}px` }} aria-hidden />
              <span className="text-muted-foreground">{s.value}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
