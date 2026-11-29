"use client";

import { useEffect, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AttemptStatus, ExamStatus, StudentExamState } from "@/lib/api/exams";

type Tone = "neutral" | "success" | "warning" | "info" | "danger" | "primary";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-transparent bg-muted text-muted-foreground",
  success: "border-transparent bg-success-soft text-success",
  warning: "border-transparent bg-warning-soft text-warning",
  info: "border-transparent bg-info-soft text-info",
  danger: "border-transparent bg-destructive-soft text-destructive",
  primary: "border-transparent bg-accent text-accent-foreground",
};

export function TonePill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="outline" className={cn(TONE_CLASS[tone], className)}>
      {children}
    </Badge>
  );
}

const EXAM_STATUS_TONE: Record<ExamStatus, Tone> = { draft: "neutral", published: "success", closed: "warning" };

export function ExamStatusPill({ status }: { status: ExamStatus }) {
  const t = useTranslations("exams");
  return <TonePill tone={EXAM_STATUS_TONE[status]}>{t(`status.${status}`)}</TonePill>;
}

const STATE_TONE: Record<StudentExamState, Tone> = {
  in_progress: "info",
  open: "success",
  upcoming: "primary",
  graded: "success",
  submitted: "info",
  missed: "danger",
  closed: "neutral",
};

export function StudentStatePill({ state }: { state: StudentExamState }) {
  const t = useTranslations("exams");
  return <TonePill tone={STATE_TONE[state]}>{t(`state.${state}`)}</TonePill>;
}

const ATTEMPT_TONE: Record<AttemptStatus, Tone> = { in_progress: "info", submitted: "warning", graded: "success" };

export function AttemptStatusPill({ status, needsReview }: { status: AttemptStatus; needsReview?: boolean }) {
  const t = useTranslations("exams");
  const key = status === "submitted" && needsReview ? "needs_review" : status;
  return <TonePill tone={needsReview && status !== "graded" ? "warning" : ATTEMPT_TONE[status]}>{t(`attempt.${key}`)}</TonePill>;
}

/** Marks come from the API as decimal strings - show them without trailing zeros. */
export function marksText(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function toNumber(value: string | number | null | undefined): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function useDateText() {
  const format = useFormatter();
  return {
    dateTime: (iso: string | null | undefined) =>
      iso ? format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) : "-",
    date: (iso: string | null | undefined) => (iso ? format.dateTime(new Date(iso), { dateStyle: "medium" }) : "-"),
    relative: (iso: string | null | undefined) => (iso ? format.relativeTime(new Date(iso)) : "-"),
    number: (n: number, options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }) =>
      format.number(n, options ?? {}),
  };
}

/** h:mm:ss or mm:ss, digits stay tabular via the parent's `tabular-nums`. */
export function clockText(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/**
 * Ticks once per second and returns the seconds left until `deadlineIso`,
 * measured on the SERVER's clock: `serverNowIso` is captured when the data
 * was fetched, so a wrong device clock cannot extend or shorten the timer.
 */
export function useCountdown(deadlineIso: string | null | undefined, serverNowIso: string | null | undefined) {
  const offset = useMemo(() => {
    if (!serverNowIso) return 0;
    return new Date(serverNowIso).getTime() - Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverNowIso]);
  const deadline = deadlineIso ? new Date(deadlineIso).getTime() : null;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (deadline === null) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  void tick;
  if (deadline === null) return null;
  return Math.max(0, Math.ceil((deadline - (Date.now() + offset)) / 1000));
}

/** Plain countdown to a moment relative to the server clock; null when no target. */
export function CountdownText({ target, serverNow }: { target: string | null; serverNow?: string | null }) {
  const [fallbackNow] = useState(() => new Date().toISOString());
  const left = useCountdown(target, serverNow ?? fallbackNow);
  if (left === null) return null;
  const days = Math.floor(left / 86400);
  const rest = left % 86400;
  return (
    <span className="tabular-nums">
      {days > 0 ? `${days}d ` : ""}
      {clockText(rest)}
    </span>
  );
}

export function questionTypeKey(type: string) {
  return `qtype.${type}`;
}
