"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import type { PaymentStatus, RequestStatus } from "@/lib/api/catalog";

const TONES = {
  pending: "bg-warning-soft text-warning",
  approved: "bg-success-soft text-success",
  verified: "bg-success-soft text-success",
  rejected: "bg-destructive-soft text-destructive",
  cancelled: "bg-muted text-muted-foreground",
} as const;

type Status = RequestStatus | PaymentStatus;

/** Colour is never the only signal: the label is always rendered. */
export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  const t = useTranslations("catalog.status");
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[status] ?? TONES.cancelled,
        className
      )}
    >
      {t(status)}
    </span>
  );
}
