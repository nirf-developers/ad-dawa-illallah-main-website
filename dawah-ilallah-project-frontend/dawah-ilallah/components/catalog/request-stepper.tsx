"use client";

import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import type { EnrollmentRequest } from "@/lib/api/catalog";

type StepState = "done" | "current" | "error" | "todo";

export function requestSteps(r: EnrollmentRequest): { key: "applied" | "payment" | "review" | "enrolled"; state: StepState }[] {
  const ps = r.payment_status;
  const cancelled = r.status === "cancelled";
  const payment: StepState =
    ps === "not_required" || ps === "verified" ? "done" : ps === "rejected" ? "error" : ps === "submitted" ? "current" : cancelled ? "todo" : "current";
  const payOk = payment === "done";
  const review: StepState =
    r.status === "approved" ? "done" : r.status === "rejected" ? "error" : cancelled ? "todo" : payOk || ps === "submitted" ? "current" : "todo";
  return [
    { key: "applied", state: "done" },
    { key: "payment", state: payment },
    { key: "review", state: review },
    { key: "enrolled", state: r.status === "approved" ? "done" : "todo" },
  ];
}

/** Horizontal stepper (vertical on narrow screens) for the life of one enrollment request. */
export function RequestStepper({ request }: { request: EnrollmentRequest }) {
  const t = useTranslations("catalog.stepper");
  const steps = requestSteps(request);
  return (
    <ol className="grid gap-3 sm:grid-cols-4" aria-label={t("label")}>
      {steps.map((s, i) => (
        <li key={s.key} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
          <div className="flex items-center gap-2 sm:w-full">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                s.state === "done" && "bg-success text-success-foreground",
                s.state === "current" && "bg-warning-soft text-warning ring-2 ring-warning/40",
                s.state === "error" && "bg-destructive-soft text-destructive ring-2 ring-destructive/30",
                s.state === "todo" && "bg-muted text-muted-foreground"
              )}
              aria-hidden
            >
              {s.state === "done" ? <Check className="size-4" /> : s.state === "error" ? <X className="size-4" /> : i + 1}
            </span>
            {i < steps.length - 1 ? <span className="hidden h-px flex-1 bg-border sm:block" aria-hidden /> : null}
          </div>
          <div>
            <p className="text-sm font-medium">{t(s.key)}</p>
            <p className="text-xs text-muted-foreground">{t(`state.${s.state}`)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
