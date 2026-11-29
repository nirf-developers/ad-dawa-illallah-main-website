"use client";

import { useFormatter, useTranslations } from "next-intl";
import { BookOpenCheck, ClipboardList, FileText } from "lucide-react";

import { cn } from "@/lib/utils";
import type { CellStatus, ItemKind } from "@/lib/api/gradebook";

/** Soft token tone per status; never ad-hoc palette colors. */
export const STATUS_TONE: Record<CellStatus, string> = {
    graded: "bg-success-soft text-success",
    pending: "bg-info-soft text-info",
    late: "bg-warning-soft text-warning",
    returned: "bg-warning-soft text-warning",
    missing: "bg-destructive-soft text-destructive",
    upcoming: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, className }: { status: CellStatus; className?: string }) {
    const t = useTranslations("gradebook.status");
    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
                STATUS_TONE[status],
                className
            )}
        >
            {t(status)}
        </span>
    );
}

export const KIND_ICON: Record<ItemKind, typeof FileText> = {
    assignment: FileText,
    exam: BookOpenCheck,
    assessment: ClipboardList,
};

export function KindLabel({ kind }: { kind: ItemKind }) {
    const t = useTranslations("gradebook.kind");
    const Icon = KIND_ICON[kind];
    return (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon className="size-3.5" aria-hidden />
            {t(kind)}
        </span>
    );
}

/** Locale-aware number / percent / date helpers with a dash for missing values. */
export function useFmt() {
    const f = useFormatter();
    return {
        num: (v: number | null | undefined, digits = 1) =>
            v === null || v === undefined ? "—" : f.number(v, { maximumFractionDigits: digits }),
        pct: (v: number | null | undefined) =>
            v === null || v === undefined ? "—" : `${f.number(v, { maximumFractionDigits: 1 })}%`,
        date: (v: string | null | undefined) =>
            v ? f.dateTime(new Date(v), { dateStyle: "medium" }) : "—",
        dateTime: (v: string | null | undefined) =>
            v ? f.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" }) : "—",
    };
}

/** Token color for a percentage (>= 80 strong, >= pass ok, below warn). */
export function percentTone(p: number | null | undefined, pass = 40) {
    if (p === null || p === undefined) return "text-muted-foreground";
    if (p >= 80) return "text-success";
    if (p >= pass) return "text-foreground";
    return "text-destructive";
}

export function PercentBar({ value, className }: { value: number | null; className?: string }) {
    const v = Math.max(0, Math.min(100, value ?? 0));
    return (
        <div
            className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
            role="progressbar"
            aria-valuenow={Math.round(v)}
            aria-valuemin={0}
            aria-valuemax={100}
        >
            <div
                className={cn("h-full rounded-full", v >= 40 ? "bg-primary" : "bg-destructive")}
                style={{ width: `${v}%` }}
            />
        </div>
    );
}

export function errorMessage(e: unknown, fallback: string): string {
    const data = (e as { response?: { data?: Record<string, unknown> } })?.response?.data;
    if (data) {
        if (typeof data.detail === "string") return data.detail;
        const first = Object.values(data)[0];
        if (typeof first === "string") return first;
        if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    }
    return fallback;
}
