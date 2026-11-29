"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "info" | "destructive" | "neutral" | "primary";

const toneClass: Record<Tone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
  destructive: "bg-destructive-soft text-destructive",
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-accent text-accent-foreground",
};

/** Small pill for a status; colour comes from semantic tokens only. */
export function StatusBadge({
  tone,
  children,
  className,
  dot = true,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        toneClass[tone],
        className
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

export const offeringStatusTone: Record<string, Tone> = {
  draft: "neutral",
  running: "success",
  completed: "info",
  cancelled: "destructive",
};

export const enrollmentStatusTone: Record<string, Tone> = {
  pending: "warning",
  active: "success",
  completed: "info",
  dropped: "neutral",
  failed: "destructive",
};

export function OfferingStatusBadge({ status }: { status: string }) {
  const t = useTranslations("academicsAdmin");
  return <StatusBadge tone={offeringStatusTone[status] ?? "neutral"}>{t(`offeringStatus.${status}` as "offeringStatus.draft")}</StatusBadge>;
}

export function EnrollmentStatusBadge({ status }: { status: string }) {
  const t = useTranslations("academicsAdmin");
  return (
    <StatusBadge tone={enrollmentStatusTone[status] ?? "neutral"}>
      {t(`enrollmentStatus.${status}` as "enrollmentStatus.active")}
    </StatusBadge>
  );
}
