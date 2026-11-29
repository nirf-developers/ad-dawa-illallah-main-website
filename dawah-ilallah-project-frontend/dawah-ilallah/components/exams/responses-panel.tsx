"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CheckCircle2, EyeOff, Inbox, Loader2, Search, Users } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { apiErrorMessage, type AttemptRow, type Exam } from "@/lib/api/exams";
import { useAttempts, useExamAction } from "@/lib/queries/exams";
import { AttemptStatusPill, marksText, useDateText } from "./shared";
import { LoadError } from "./staff-shared";

type Filter = "all" | "needs_review" | "submitted" | "graded" | "in_progress";
const FILTERS: Filter[] = ["all", "needs_review", "submitted", "graded", "in_progress"];

function filterParams(f: Filter): Record<string, unknown> {
  if (f === "needs_review") return { needs_review: true, status: "submitted" };
  if (f === "all") return {};
  return { status: f };
}

function durationText(seconds: number | null) {
  if (seconds === null) return "-";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m ${String(s).padStart(2, "0")}s`;
}

/** Attempts table with filters + release control. Used in the Responses tab and the /responses page. */
export function ResponsesPanel({ exam }: { exam: Exam }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const confirm = useConfirm();
  const action = useExamAction(exam.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const { data, isLoading, isError, refetch } = useAttempts(exam.id, filterParams(filter));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data ?? [];
    return q
      ? list.filter((r) => r.student.full_name.toLowerCase().includes(q) || r.student.username.toLowerCase().includes(q))
      : list;
  }, [data, search]);

  const firstUngraded = (data ?? []).find((r) => r.status === "submitted" && r.needs_review);

  const toggleRelease = async () => {
    const release = !exam.results_published;
    const ok = await confirm({
      title: release ? t("lifecycle.release_title") : t("lifecycle.hide_title"),
      description: release ? t("lifecycle.release_body") : t("lifecycle.hide_body"),
      confirmLabel: release ? t("lifecycle.release") : t("lifecycle.hide"),
    });
    if (!ok) return;
    try {
      await action.mutateAsync(release ? "release-results" : "hide-results");
      toast.success(t(release ? "lifecycle.done_release_results" : "lifecycle.done_hide_results"));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("staff.action_failed")));
    }
  };

  const c = exam.counts;

  return (
    <div className="space-y-4">
      {c ? (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(
            [
              ["in_progress", c.in_progress],
              ["needs_review", c.needs_review],
              ["submitted", c.submitted],
              ["graded", c.graded],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-lg border bg-card px-3 py-2.5">
              <dt className="text-xs text-muted-foreground">{t(`attempt.${k}`)}</dt>
              <dd className="text-xl font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("responses.search")}
              aria-label={t("responses.search")}
              className="ps-8 sm:w-60"
            />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <SelectTrigger className="sm:w-48" aria-label={t("responses.filter")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((f) => (
                <SelectItem key={f} value={f}>
                  {f === "all" ? t("responses.all") : t(`attempt.${f}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-2">
          {firstUngraded ? (
            <Button asChild size="sm">
              <Link href={`/exam-builder/${exam.id}/responses/${firstUngraded.id}`}>{t("responses.start_grading")}</Link>
            </Button>
          ) : null}
          {exam.status !== "draft" ? (
            <Button size="sm" variant="outline" onClick={toggleRelease} disabled={action.isPending}>
              {action.isPending ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : exam.results_published ? (
                <EyeOff aria-hidden />
              ) : (
                <CheckCircle2 aria-hidden />
              )}
              {exam.results_published ? t("lifecycle.hide") : t("lifecycle.release")}
            </Button>
          ) : null}
        </div>
      </div>

      {exam.results_visibility === "manual" && !exam.results_published && exam.status !== "draft" ? (
        <p className="rounded-lg bg-info-soft px-3 py-2 text-sm text-info">{t("responses.manual_hint")}</p>
      ) : null}

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <StateView
          icon={filter === "all" && !search ? Users : Inbox}
          title={filter === "all" && !search ? t("responses.empty_title") : t("responses.no_match")}
          description={filter === "all" && !search ? t("responses.empty_body") : undefined}
          className="rounded-xl border border-dashed py-10 md:py-12"
        />
      ) : (
        <>
          {/* Table on wide screens */}
          <div className="hidden overflow-x-auto rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-start text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 text-start font-medium">{t("responses.student")}</th>
                  <th scope="col" className="px-3 py-2 text-start font-medium">{t("responses.status")}</th>
                  <th scope="col" className="px-3 py-2 text-start font-medium">{t("responses.submitted")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{t("responses.time")}</th>
                  <th scope="col" className="px-3 py-2 text-end font-medium">{t("responses.score")}</th>
                  <th scope="col" className="px-3 py-2"><span className="sr-only">{t("responses.open")}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2.5">
                      <div className="font-medium">{r.student.full_name || r.student.username}</div>
                      <div className="text-xs text-muted-foreground">
                        {r.student.username}
                        {r.attempt_number > 1 ? ` · ${t("intro.attempt_n", { n: r.attempt_number })}` : ""}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <AttemptStatusPill status={r.status} needsReview={r.needs_review} />
                        {r.auto_submitted ? (
                          <span className="text-xs text-muted-foreground">{t("responses.auto")}</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{d.dateTime(r.submitted_at)}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums text-muted-foreground">{durationText(r.time_taken_seconds)}</td>
                    <td className="px-3 py-2.5 text-end tabular-nums">
                      <ScoreText row={r} />
                    </td>
                    <td className="px-3 py-2.5 text-end">
                      {r.status !== "in_progress" ? (
                        <Button asChild size="sm" variant={r.needs_review ? "default" : "outline"}>
                          <Link href={`/exam-builder/${exam.id}/responses/${r.id}`}>
                            {r.needs_review ? t("responses.grade") : t("responses.open")}
                          </Link>
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Cards on phones */}
          <ul className="space-y-2 md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="space-y-2 rounded-lg border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.student.full_name || r.student.username}</div>
                    <div className="text-xs text-muted-foreground">{d.dateTime(r.submitted_at)}</div>
                  </div>
                  <AttemptStatusPill status={r.status} needsReview={r.needs_review} />
                </div>
                <div className="flex items-center justify-between gap-2 text-sm tabular-nums">
                  <ScoreText row={r} />
                  {r.status !== "in_progress" ? (
                    <Button asChild size="sm" variant={r.needs_review ? "default" : "outline"}>
                      <Link href={`/exam-builder/${exam.id}/responses/${r.id}`}>
                        {r.needs_review ? t("responses.grade") : t("responses.open")}
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ScoreText({ row }: { row: AttemptRow }) {
  const t = useTranslations("exams");
  if (row.status === "in_progress") return <span className="text-muted-foreground">-</span>;
  return (
    <span>
      <span className="font-medium">{marksText(row.score)}</span>
      <span className="text-muted-foreground"> / {marksText(row.max_score)}</span>
      {row.ungraded_count > 0 ? (
        <span className="ms-1 text-xs text-warning">{t("responses.pending_n", { count: row.ungraded_count })}</span>
      ) : null}
    </span>
  );
}
