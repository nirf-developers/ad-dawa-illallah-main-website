"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  FastForward,
  FileText,
  Loader2,
  Lock,
  Paperclip,
  X,
} from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useConfirm } from "@/components/providers/confirm-provider";
import { cn } from "@/lib/utils";
import {
  apiErrorMessage,
  finalizeAttempt,
  gradeAttempt,
  type AnswerRow,
  type AttemptDetail,
  type KeyedQuestion,
} from "@/lib/api/exams";
import { examKeys, useAttemptDetail } from "@/lib/queries/exams";
import { AttemptStatusPill, marksText, toNumber, useDateText } from "./shared";
import { LoadError, PageSkeleton, useExamPermissions } from "./staff-shared";

type Drafts = Record<number, { marks: string; feedback: string }>;

function initialDrafts(a: AttemptDetail): Drafts {
  const out: Drafts = {};
  for (const item of a.items) {
    if (!item.answer) continue;
    out[item.answer.id] = {
      marks: item.answer.marks_awarded === null || item.answer.marks_awarded === undefined ? "" : marksText(item.answer.marks_awarded),
      feedback: item.answer.feedback ?? "",
    };
  }
  return out;
}

export function SpeedGrader({ examId, attemptId }: { examId: number; attemptId: number }) {
  const t = useTranslations("exams");
  const { canGrade, loading } = useExamPermissions();
  const { data, isLoading, isError, error, refetch } = useAttemptDetail(attemptId);

  if (loading || isLoading) return <PageSkeleton rows={5} />;
  if (!canGrade) return <Forbidden />;
  if (isError || !data) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    return status === 404 ? (
      <StateView
        icon={Lock}
        title={t("grader.not_found_title")}
        description={t("grader.not_found_body")}
        actions={
          <Button variant="outline" asChild>
            <Link href={`/exam-builder/${examId}/responses`}>{t("grader.back")}</Link>
          </Button>
        }
      />
    ) : (
      <LoadError onRetry={() => refetch()} />
    );
  }
  return <Grader key={data.id} examId={examId} attempt={data} />;
}

function Grader({ examId, attempt }: { examId: number; attempt: AttemptDetail }) {
  const t = useTranslations("exams");
  const d = useDateText();
  const router = useRouter();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Drafts>(() => initialDrafts(attempt));
  const [overall, setOverall] = useState(attempt.feedback ?? "");
  const [saving, setSaving] = useState<"save" | "finalize" | null>(null);
  const saved = useMemo(() => initialDrafts(attempt), [attempt]);

  // Reset drafts when the server copy changes (after save / finalize).
  const [syncedFrom, setSyncedFrom] = useState(attempt);
  if (syncedFrom !== attempt) {
    setSyncedFrom(attempt);
    setDrafts(initialDrafts(attempt));
    setOverall(attempt.feedback ?? "");
  }

  const changedRows = Object.entries(drafts).filter(
    ([id, v]) => saved[Number(id)]?.marks !== v.marks || saved[Number(id)]?.feedback !== v.feedback
  );
  const dirty = changedRows.length > 0 || overall !== (attempt.feedback ?? "");

  const invalid = attempt.items.some(({ question: q, answer: a }) => {
    if (!a) return false;
    const v = drafts[a.id]?.marks ?? "";
    if (v === "") return false;
    const n = Number(v);
    return !Number.isFinite(n) || n > toNumber(q.marks) || n < -toNumber(q.negative_marks);
  });

  const runningTotal = attempt.items.reduce((sum, { answer: a }) => {
    if (!a) return sum;
    const v = drafts[a.id]?.marks;
    return sum + (v === undefined || v === "" ? toNumber(a.marks_awarded) : toNumber(v));
  }, 0);
  const pending = attempt.items.filter(({ answer: a }) => a?.needs_review && (drafts[a.id]?.marks ?? "") === "").length;

  const refresh = (next: AttemptDetail) => {
    qc.setQueryData(examKeys.attempt(next.id), next);
    qc.invalidateQueries({ queryKey: ["exams", "attempts", examId] });
    qc.invalidateQueries({ queryKey: examKeys.detail(examId) });
  };

  const save = async (): Promise<boolean> => {
    if (invalid) {
      toast.error(t("grader.err_range"));
      return false;
    }
    setSaving("save");
    try {
      const next = await gradeAttempt(attempt.id, {
        answers: changedRows.map(([id, v]) => ({
          id: Number(id),
          marks_awarded: v.marks === "" ? null : v.marks,
          feedback: v.feedback,
        })),
        feedback: overall,
      });
      refresh(next);
      toast.success(t("grader.saved"));
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
      return false;
    } finally {
      setSaving(null);
    }
  };

  const finalize = async () => {
    if (dirty && !(await save())) return;
    let force = false;
    if (pending > 0) {
      const ok = await confirm({
        title: t("grader.force_title"),
        description: t("grader.force_body", { count: pending }),
        confirmLabel: t("grader.finalize"),
        destructive: true,
      });
      if (!ok) return;
      force = true;
    }
    setSaving("finalize");
    try {
      const next = await finalizeAttempt(attempt.id, { feedback: overall, force });
      refresh(next);
      toast.success(t("grader.finalized"));
      if (next.navigation.next_ungraded) go(next.navigation.next_ungraded, true);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("builder.save_failed")));
    } finally {
      setSaving(null);
    }
  };

  const go = useCallback(
    async (id: number | null, skipCheck = false) => {
      if (!id) return;
      if (!skipCheck && dirty) {
        const ok = await confirm({
          title: t("grader.unsaved_title"),
          description: t("grader.unsaved_body"),
          confirmLabel: t("grader.leave"),
          destructive: true,
        });
        if (!ok) return;
      }
      router.push(`/exam-builder/${examId}/responses/${id}`);
    },
    [confirm, dirty, examId, router, t]
  );

  // J / K = next / previous student (ignored while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      if (e.key === "j" || e.key === "J") go(attempt.navigation.next);
      else if (e.key === "k" || e.key === "K") go(attempt.navigation.prev);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [attempt.navigation, go]);

  const nav = attempt.navigation;
  const pass = attempt.exam_detail.pass_marks;

  return (
    <div className="space-y-5 pb-24">
      <div className="space-y-3">
        <Link
          href={`/exam-builder/${examId}/responses`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> {t("grader.back")}
        </Link>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{attempt.exam_detail.title}</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{attempt.student.full_name || attempt.student.username}</h1>
              <AttemptStatusPill status={attempt.status} needsReview={attempt.needs_review} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("intro.attempt_n", { n: attempt.attempt_number })} · {t("result.submitted_on", { date: d.dateTime(attempt.submitted_at) })}
              {attempt.auto_submitted ? ` · ${t("responses.auto")}` : ""}
              {attempt.graded_by ? ` · ${t("grader.graded_by", { name: attempt.graded_by })}` : ""}
            </p>
          </div>
          <nav aria-label={t("grader.student_nav")} className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => go(nav.prev)} disabled={!nav.prev} aria-keyshortcuts="k">
              <ChevronLeft aria-hidden /> {t("grader.prev")}
            </Button>
            <span className="text-sm tabular-nums text-muted-foreground">
              {nav.position ? t("grader.position", { n: nav.position, total: nav.total }) : null}
            </span>
            <Button variant="outline" size="sm" onClick={() => go(nav.next)} disabled={!nav.next} aria-keyshortcuts="j">
              {t("grader.next")} <ChevronRight aria-hidden />
            </Button>
            <Button size="sm" variant="secondary" onClick={() => go(nav.next_ungraded)} disabled={!nav.next_ungraded}>
              <FastForward aria-hidden /> {t("grader.next_ungraded")}
            </Button>
          </nav>
        </div>
        <p className="text-xs text-muted-foreground">{t("grader.shortcuts")}</p>
      </div>

      <ol className="space-y-3">
        {attempt.items.map((item, i) => (
          <GradeItem
            key={item.question.id}
            n={i + 1}
            question={item.question}
            sectionTitle={item.section?.title}
            answer={item.answer}
            draft={item.answer ? drafts[item.answer.id] : undefined}
            onChange={(patch) =>
              item.answer &&
              setDrafts((prev) => ({ ...prev, [item.answer!.id]: { ...prev[item.answer!.id], ...patch } }))
            }
          />
        ))}
      </ol>

      <section className="space-y-2 rounded-xl border bg-card p-4">
        <Label htmlFor="overall-feedback" className="text-base font-semibold">
          {t("result.instructor_feedback")}
        </Label>
        <Textarea
          id="overall-feedback"
          rows={3}
          value={overall}
          onChange={(e) => setOverall(e.target.value)}
          placeholder={t("grader.overall_hint")}
        />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur md:sticky md:-mx-1 md:rounded-lg md:border">
        <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm tabular-nums" aria-live="polite">
            <span className="text-muted-foreground">{t("grader.total")} </span>
            <span className="text-lg font-semibold">{marksText(runningTotal)}</span>
            <span className="text-muted-foreground"> / {marksText(attempt.max_score)}</span>
            {pass !== null ? (
              <span className={cn("ms-2 text-xs font-medium", runningTotal >= toNumber(pass) ? "text-success" : "text-destructive")}>
                {runningTotal >= toNumber(pass) ? t("result.passed") : t("result.failed")}
              </span>
            ) : null}
            {pending > 0 ? <span className="ms-2 text-xs text-warning">{t("responses.pending_n", { count: pending })}</span> : null}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={save} disabled={!dirty || !!saving}>
              {saving === "save" ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t("grader.save")}
            </Button>
            <Button onClick={finalize} disabled={!!saving || invalid}>
              {saving === "finalize" ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
              {attempt.status === "graded" && !dirty ? t("grader.regrade") : t("grader.finalize")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AnswerView({ q, a }: { q: KeyedQuestion; a: AnswerRow | null }) {
  const t = useTranslations("exams");
  if (!a || (!a.selected_options.length && !a.text_answer && a.scale_value === null && !a.attachment_ids.length)) {
    return <p className="text-sm italic text-muted-foreground">{t("result.no_answer")}</p>;
  }
  if (q.options.length) {
    return (
      <ul className="space-y-1.5">
        {q.options.map((o) => {
          const picked = a.selected_options.includes(o.id);
          const correct = !!o.is_correct;
          return (
            <li
              key={o.id}
              className={cn(
                "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
                picked && correct && "border-success/40 bg-success-soft",
                picked && !correct && "border-destructive/40 bg-destructive-soft",
                !picked && correct && "border-dashed border-success/60"
              )}
            >
              {picked ? (
                correct ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              ) : (
                <CircleDot className="mt-0.5 size-4 shrink-0 text-muted-foreground/40" aria-hidden />
              )}
              <span className="min-w-0 flex-1">{o.text}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {picked ? t("grader.picked") : null}
                {picked && correct ? " · " : null}
                {correct ? t("result.correct") : null}
              </span>
            </li>
          );
        })}
      </ul>
    );
  }
  if (q.type === "scale") {
    return (
      <p className="text-sm">
        <span className="font-semibold tabular-nums">{a.scale_value ?? "-"}</span>
        {q.correct_value !== null && q.correct_value !== undefined ? (
          <span className="ms-2 text-muted-foreground">
            ({t("result.correct")}: <span className="tabular-nums">{q.correct_value}</span>)
          </span>
        ) : null}
      </p>
    );
  }
  if (q.type === "file") {
    return (
      <ul className="space-y-1">
        {(a.attachments ?? []).map((f) => (
          <li key={f.id} className="flex items-center gap-2 text-sm">
            <Paperclip className="size-4 text-muted-foreground" aria-hidden />
            <span className="truncate">{f.name}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{Math.ceil(f.size / 1024)} KB</span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="space-y-2">
      <p className="whitespace-pre-wrap rounded-md bg-muted/50 px-3 py-2 text-sm">{a.text_answer}</p>
      {q.accepted_answers?.length ? (
        <p className="text-xs text-muted-foreground">
          {t("result.accepted")}: {q.accepted_answers.join(", ")}
        </p>
      ) : null}
    </div>
  );
}

function GradeItem({
  n,
  question: q,
  sectionTitle,
  answer: a,
  draft,
  onChange,
}: {
  n: number;
  question: KeyedQuestion;
  sectionTitle?: string;
  answer: AnswerRow | null;
  draft?: { marks: string; feedback: string };
  onChange: (patch: Partial<{ marks: string; feedback: string }>) => void;
}) {
  const t = useTranslations("exams");
  const max = toNumber(q.marks);
  const min = -toNumber(q.negative_marks);
  const value = draft?.marks ?? "";
  const num = Number(value);
  const outOfRange = value !== "" && (!Number.isFinite(num) || num > max || num < min);
  const id = `marks-${q.id}`;

  return (
    <li
      className={cn(
        "space-y-3 rounded-xl border bg-card p-4",
        a?.needs_review && value === "" && "border-warning/60"
      )}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {sectionTitle ? <p className="text-xs text-muted-foreground">{sectionTitle}</p> : null}
          <p className="font-medium">
            <span className="me-1 tabular-nums text-muted-foreground">{n}.</span>
            {q.prompt}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{t(`qtype.${q.type}`)}</span>
          {a?.needs_review ? (
            <span className="rounded-full bg-warning-soft px-2 py-0.5 font-medium text-warning">{t("attempt.needs_review")}</span>
          ) : a?.manually_graded ? (
            <span className="rounded-full bg-info-soft px-2 py-0.5 font-medium text-info">{t("grader.manual")}</span>
          ) : null}
        </div>
      </div>

      <AnswerView q={q} a={a} />

      {q.explanation ? (
        <p className="flex gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <FileText className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            <span className="font-medium">{t("result.explanation")}: </span>
            {q.explanation}
          </span>
        </p>
      ) : null}

      {a ? (
        <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <div className="space-y-1.5">
            <Label htmlFor={id}>{t("grader.marks_label", { max: marksText(max) })}</Label>
            <Input
              id={id}
              type="number"
              inputMode="decimal"
              step="0.25"
              min={min}
              max={max}
              value={value}
              onChange={(e) => onChange({ marks: e.target.value })}
              placeholder={a.needs_review ? t("grader.ungraded") : marksText(a.marks_awarded)}
              aria-invalid={outOfRange || undefined}
              aria-describedby={outOfRange ? `${id}-err` : undefined}
              className="tabular-nums"
            />
            {outOfRange ? (
              <p id={`${id}-err`} className="text-xs text-destructive">
                {t("grader.range", { min: marksText(min), max: marksText(max) })}
              </p>
            ) : (
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange({ marks: "0" })}>
                  0
                </Button>
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onChange({ marks: marksText(max) })}>
                  {t("grader.full")}
                </Button>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`fb-${q.id}`}>{t("result.feedback")}</Label>
            <Textarea
              id={`fb-${q.id}`}
              rows={2}
              value={draft?.feedback ?? ""}
              onChange={(e) => onChange({ feedback: e.target.value })}
            />
          </div>
        </div>
      ) : null}
    </li>
  );
}
