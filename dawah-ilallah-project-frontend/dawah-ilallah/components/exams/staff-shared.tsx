"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import { useAuthStore } from "@/store/auth-store";

/** Staff permissions for the exam builder and grading screens. */
export function useExamPermissions() {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const loading = useAuthStore((s) => s.loading);
  const canAuthor = hasPermission("EXAM_MANAGE");
  const canGrade = canAuthor || hasPermission("EXAMS_GRADE");
  return { canAuthor, canGrade, loading };
}

export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="space-y-2 pt-2">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("exams");
  return (
    <StateView
      icon={AlertTriangle}
      tone="danger"
      title={t("common.load_error_title")}
      description={t("common.load_error_body")}
      actions={<Button onClick={onRetry}>{t("common.retry")}</Button>}
    />
  );
}

/** ISO string -> value for <input type="datetime-local"> in the browser's zone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
