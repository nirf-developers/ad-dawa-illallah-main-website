"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Cloud, CloudOff, Flag, Loader2, Send, Timer } from "lucide-react";
import { toast } from "sonner";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { cn } from "@/lib/utils";
import {
  apiErrorMessage,
  saveAnswers,
  startExam,
  submitAttempt,
  type AnswerInput,
  type KeyedQuestion,
  type TakingAttempt,
} from "@/lib/api/exams";
import { examKeys, useTakingAttempt } from "@/lib/queries/exams";
import { clockText, marksText, useCountdown } from "./shared";
import { EMPTY_ANSWER, TakeQuestionInput, isAnswered, type LocalAnswer } from "./take-question";

type SaveState = "idle" | "saving" | "saved" | "error";

function toInput(q: KeyedQuestion, a: LocalAnswer): AnswerInput {
  const base: AnswerInput = { question: q.id, flagged: a.flagged };
  switch (q.type) {
    case "mcq":
    case "checkbox":
    case "dropdown":
    case "true_false":
      return { ...base, selected_options: a.selected };
    case "short":
    case "paragraph":
      return { ...base, text_answer: a.text };
    case "scale":
      return { ...base, scale_value: a.scale };
    case "file":
      return { ...base, attachment_ids: a.files.map((f) => f.id) };
  }
}

function initialAnswers(attempt: TakingAttempt): Record<number, LocalAnswer> {
  const out: Record<number, LocalAnswer> = {};
  for (const row of attempt.answers) {
    out[row.question] = {
      selected: row.selected_options ?? [],
      text: row.text_answer ?? "",
      scale: row.scale_value ?? null,
      files: row.attachments ?? [],
      flagged: !!row.flagged,
    };
  }
  return out;
}

/* ─── Entry: start/resume, then load the attempt ─────────────────────────── */

export function ExamTaker({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const router = useRouter();
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    startExam(examId)
      .then((r) => setAttemptId(r.attempt_id))
      .catch((e) => setStartError(apiErrorMessage(e, t("intro.start_failed"))));
  }, [examId, t]);

  const { data: attempt, isError, refetch } = useTakingAttempt(attemptId);

  useEffect(() => {
    if (attempt && attempt.status !== "in_progress") router.replace(`/exams/${examId}/result`);
  }, [attempt, examId, router]);

  if (startError) {
    return (
      <StateView
        icon={AlertTriangle}
        tone="danger"
        title={t("take.cannot_start")}
        description={startError}
        actions={
          <Button asChild variant="outline">
            <Link href={`/exams/${examId}`}>{t("intro.back")}</Link>
          </Button>
        }
      />
    );
  }
  if (isError) {
    return (
      <StateView
        icon={AlertTriangle}
        tone="danger"
        title={t("common.load_error_title")}
        description={t("common.load_error_body")}
        actions={<Button onClick={() => refetch()}>{t("common.retry")}</Button>}
      />
    );
  }
  if (!attempt || attempt.status !== "in_progress") {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-6" aria-busy aria-label={t("take.loading")}>
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  return <TakerInner key={attempt.id} attempt={attempt} examId={examId} />;
}

/* ─── The exam surface ───────────────────────────────────────────────────── */

function TakerInner({ attempt, examId }: { attempt: TakingAttempt; examId: number }) {
  const t = useTranslations("exams");
  const router = useRouter();
  const qc = useQueryClient();
  const confirm = useConfirm();

  const questions = attempt.questions;
  const [answers, setAnswers] = useState<Record<number, LocalAnswer>>(() => initialAnswers(attempt));
  const answersRef = useRef(answers);
  const [index, setIndex] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [clock, setClock] = useState({ deadline: attempt.deadline_at, serverNow: attempt.server_now });
  const [submitting, setSubmitting] = useState(false);
  const [announce, setAnnounce] = useState("");

  const dirty = useRef(new Set<number>());
  const saveTimer = useRef<number | null>(null);
  const retryTimer = useRef<number | null>(null);
  const inFlight = useRef(false);
  const again = useRef(false);
  const submittingRef = useRef(false);
  const finished = useRef(false);

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const goToResult = useCallback(() => {
    finished.current = true;
    qc.invalidateQueries({ queryKey: examKeys.mine });
    qc.invalidateQueries({ queryKey: examKeys.myExam(examId) });
    router.replace(`/exams/${examId}/result`);
  }, [qc, router, examId]);

  /* autosave ------------------------------------------------------------- */
  const flush = useCallback(async () => {
    if (submittingRef.current) return;
    if (inFlight.current) {
      again.current = true;
      return;
    }
    const ids = [...dirty.current];
    if (!ids.length) return;
    dirty.current.clear();
    inFlight.current = true;
    setSaveState("saving");
    try {
      const payload = ids
        .map((id) => {
          const q = byId.get(id);
          return q ? toInput(q, answersRef.current[id] ?? EMPTY_ANSWER) : null;
        })
        .filter((x): x is AnswerInput => x !== null);
      const res = await saveAnswers(attempt.id, payload);
      setClock({ deadline: res.deadline_at, serverNow: res.server_now });
      setSaveState(dirty.current.size ? "saving" : "saved");
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        goToResult();
        return;
      }
      ids.forEach((id) => dirty.current.add(id));
      setSaveState("error");
      if (status === 400) toast.error(apiErrorMessage(e, t("take.save_failed")));
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
      retryTimer.current = window.setTimeout(() => void flush(), 6000);
    } finally {
      inFlight.current = false;
      if (again.current || dirty.current.size) {
        again.current = false;
        if (saveTimer.current) window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => void flush(), 800);
      }
    }
  }, [attempt.id, byId, goToResult, t]);

  const update = useCallback(
    (qid: number, next: LocalAnswer) => {
      answersRef.current = { ...answersRef.current, [qid]: next };
      setAnswers(answersRef.current);
      dirty.current.add(qid);
      setSaveState("saving");
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => void flush(), 900);
    },
    [flush]
  );

  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
    },
    []
  );

  /* leaving the page ----------------------------------------------------- */
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (finished.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  /* submit --------------------------------------------------------------- */
  const doSubmit = useCallback(
    async (auto: boolean) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
      const all = questions.map((q) => toInput(q, answersRef.current[q.id] ?? EMPTY_ANSWER));
      const attemptsAllowed = auto ? 6 : 1;
      for (let i = 0; i < attemptsAllowed; i++) {
        try {
          await submitAttempt(attempt.id, all);
          if (auto) toast.info(t("take.auto_submitted"));
          goToResult();
          return;
        } catch (e) {
          const status = (e as { response?: { status?: number } })?.response?.status;
          if (status === 409) {
            goToResult();
            return;
          }
          if (i === attemptsAllowed - 1) {
            toast.error(apiErrorMessage(e, t("take.submit_failed")));
          } else {
            await new Promise((r) => setTimeout(r, 2500));
          }
        }
      }
      if (auto) {
        // The server auto-submits expired attempts itself; just move on.
        goToResult();
        return;
      }
      submittingRef.current = false;
      setSubmitting(false);
    },
    [attempt.id, goToResult, questions, t]
  );

  const remaining = useCountdown(clock.deadline, clock.serverNow);
  const timed = remaining !== null;
  const autoFired = useRef(false);
  useEffect(() => {
    if (timed && remaining === 0 && !autoFired.current) {
      autoFired.current = true;
      void doSubmit(true);
    }
  }, [timed, remaining, doSubmit]);

  useEffect(() => {
    if (remaining === 300) setAnnounce(t("take.five_min_left"));
    else if (remaining === 60) setAnnounce(t("take.one_min_left"));
    else if (remaining === 0 && timed) setAnnounce(t("take.time_up"));
  }, [remaining, timed, t]);

  async function requestSubmit() {
    const unanswered = questions
      .map((q, i) => ({ q, n: i + 1 }))
      .filter(({ q }) => !isAnswered(q, answers[q.id]))
      .map(({ n }) => n);
    const flagged = questions.map((q, i) => ({ q, n: i + 1 })).filter(({ q }) => answers[q.id]?.flagged);
    const ok = await confirm({
      title: t("take.submit_title"),
      description: (
        <span className="block space-y-2 text-start">
          <span className="block">
            {unanswered.length
              ? t("take.submit_unanswered", { count: unanswered.length })
              : t("take.submit_all_answered")}
          </span>
          {unanswered.length ? (
            <span className="block font-medium tabular-nums text-foreground">
              {t("take.question_numbers", { list: unanswered.join(", ") })}
            </span>
          ) : null}
          {flagged.length ? (
            <span className="block text-warning">
              {t("take.submit_flagged", { count: flagged.length, list: flagged.map((f) => f.n).join(", ") })}
            </span>
          ) : null}
          <span className="block">{t("take.submit_final")}</span>
        </span>
      ),
      confirmLabel: t("take.submit_confirm"),
    });
    if (ok) void doSubmit(false);
  }

  /* render --------------------------------------------------------------- */
  const q = questions[index];
  const answer = q ? answers[q.id] ?? EMPTY_ANSWER : EMPTY_ANSWER;
  const answeredCount = questions.filter((x) => isAnswered(x, answers[x.id])).length;
  const section = q && q.section ? attempt.sections.find((s) => s.id === q.section) : undefined;
  const prevSection =
    index > 0 && questions[index - 1].section ? questions[index - 1].section : null;
  const showSection = section && (index === 0 || prevSection !== q.section);

  const low = timed && remaining! <= 300;
  const critical = timed && remaining! <= 60;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.altKey && e.key === "ArrowRight") setIndex((i) => Math.min(i + 1, questions.length - 1));
      if (e.altKey && e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [questions.length]);

  if (!q) {
    return <StateView icon={AlertTriangle} title={t("take.no_questions")} />;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold sm:text-base">{attempt.exam.title}</h1>
            <p className="truncate text-xs text-muted-foreground">
              {t("take.progress", { answered: answeredCount, total: questions.length })}
            </p>
          </div>
          <SaveIndicator state={saveState} onRetry={() => void flush()} />
          {timed ? (
            <div
              role="timer"
              aria-label={t("take.time_left")}
              className={cn(
                "flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm font-semibold tabular-nums",
                critical
                  ? "border-transparent bg-destructive-soft text-destructive"
                  : low
                    ? "border-transparent bg-warning-soft text-warning"
                    : "bg-card text-foreground"
              )}
            >
              <Timer className="size-4" aria-hidden />
              {clockText(remaining!)}
            </div>
          ) : null}
          <Button onClick={requestSubmit} disabled={submitting} size="sm">
            {submitting ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            <span className="hidden sm:inline">{t("take.submit")}</span>
          </Button>
        </div>
        {timed ? (
          <div className="h-0.5 w-full bg-muted" aria-hidden>
            <div
              className={cn("h-full transition-[width] duration-1000 ease-linear", critical ? "bg-destructive" : low ? "bg-warning" : "bg-primary")}
              style={{
                width: `${Math.min(
                  100,
                  attempt.exam.duration_minutes ? (remaining! / (attempt.exam.duration_minutes * 60)) * 100 : 100
                )}%`,
              }}
            />
          </div>
        ) : null}
      </header>

      <div className="sr-only" role="status" aria-live="assertive">
        {announce}
      </div>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[1fr_16rem]">
        <div className="min-w-0 space-y-4">
          {showSection && section ? (
            <div className="rounded-lg bg-accent/60 px-4 py-3">
              <h2 className="text-sm font-semibold">{section.title}</h2>
              {section.description ? <p className="mt-1 text-sm text-muted-foreground">{section.description}</p> : null}
            </div>
          ) : null}

          <article className="space-y-5 rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="take-q-prompt">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  {t("take.question_of", { n: index + 1, total: questions.length })}
                  {" · "}
                  {t("take.marks", { marks: marksText(q.marks) })}
                  {Number(q.negative_marks) > 0 ? ` · ${t("take.negative", { marks: marksText(q.negative_marks) })}` : ""}
                  {q.required ? <span className="text-destructive"> · {t("take.required")}</span> : null}
                </p>
                <h2 id="take-q-prompt" className="whitespace-pre-wrap text-base font-medium leading-relaxed">
                  {q.prompt}
                </h2>
                {q.help_text ? <p className="text-sm text-muted-foreground">{q.help_text}</p> : null}
              </div>
              <Button
                type="button"
                variant={answer.flagged ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={answer.flagged}
                onClick={() => update(q.id, { ...answer, flagged: !answer.flagged })}
                className={cn(answer.flagged && "bg-warning-soft text-warning hover:bg-warning-soft")}
              >
                <Flag aria-hidden />
                <span className="hidden sm:inline">{answer.flagged ? t("take.flagged") : t("take.flag")}</span>
              </Button>
            </div>

            <TakeQuestionInput
              question={q}
              answer={answer}
              attemptId={attempt.id}
              disabled={submitting}
              onChange={(next) => update(q.id, next)}
            />
          </article>

          <div className="flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
              <ChevronLeft aria-hidden className="rtl:rotate-180" /> {t("take.previous")}
            </Button>
            {index < questions.length - 1 ? (
              <Button onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>
                {t("take.next")} <ChevronRight aria-hidden className="rtl:rotate-180" />
              </Button>
            ) : (
              <Button onClick={requestSubmit} disabled={submitting}>
                <Send aria-hidden /> {t("take.submit")}
              </Button>
            )}
          </div>
        </div>

        <aside aria-label={t("take.palette")} className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-3 rounded-xl border bg-card p-4">
            <h2 className="text-sm font-semibold">{t("take.palette")}</h2>
            <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-5">
              {questions.map((x, i) => {
                const a = answers[x.id];
                const done = isAnswered(x, a);
                return (
                  <li key={x.id}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      aria-current={i === index ? "step" : undefined}
                      aria-label={t("take.palette_item", {
                        n: i + 1,
                        status: a?.flagged ? t("take.flagged") : done ? t("take.answered") : t("take.unanswered"),
                      })}
                      className={cn(
                        "relative flex aspect-square w-full items-center justify-center rounded-md border text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        done ? "border-transparent bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
                        i === index && "ring-2 ring-ring ring-offset-2 ring-offset-card"
                      )}
                    >
                      {i + 1}
                      {a?.flagged ? (
                        <span className="absolute -end-1 -top-1 size-2.5 rounded-full border-2 border-card bg-warning" aria-hidden />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
            <ul className="space-y-1 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-sm bg-primary" aria-hidden /> {t("take.answered")}
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-sm border bg-background" aria-hidden /> {t("take.unanswered")}
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-full bg-warning" aria-hidden /> {t("take.flagged")}
              </li>
            </ul>
          </div>
        </aside>
      </main>
    </div>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const t = useTranslations("exams");
  if (state === "error") {
    return (
      <div className="flex items-center gap-1.5 text-xs text-destructive" role="alert">
        <CloudOff className="size-4" aria-hidden />
        <span className="hidden sm:inline">{t("take.save_error")}</span>
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status" aria-live="polite">
      {state === "saving" ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : state === "saved" ? (
        <Check className="size-4 text-success" aria-hidden />
      ) : (
        <Cloud className="size-4" aria-hidden />
      )}
      <span className="hidden sm:inline">
        {state === "saving" ? t("take.saving") : state === "saved" ? t("take.saved") : t("take.autosave_on")}
      </span>
    </div>
  );
}
