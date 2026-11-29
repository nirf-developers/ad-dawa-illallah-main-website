"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useDebounced } from "./utils";

/** Page wrapper used by every academics admin screen. */
export function AdminPage({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8", className)}>{children}</div>;
}

/** Search box that reports its value after the user pauses typing. */
export function SearchInput({
  value,
  onSearch,
  placeholder,
  label,
  className,
}: {
  value: string;
  onSearch: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const debounced = useDebounced(text, 350);

  // Follow external resets (e.g. "Clear filters").
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (debounced !== value) onSearch(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        className="pl-9"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}

/** Search + filters + "Clear" in one responsive row. */
export function FilterToolbar({
  children,
  canClear,
  onClear,
  trailing,
}: {
  children: React.ReactNode;
  canClear?: boolean;
  onClear?: () => void;
  trailing?: React.ReactNode;
}) {
  const t = useTranslations("academicsAdmin.common");
  return (
    <div role="search" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      {children}
      {canClear && onClear ? (
        <Button variant="ghost" size="sm" onClick={onClear} className="self-start sm:self-auto">
          <X aria-hidden /> {t("clear_filters")}
        </Button>
      ) : null}
      {trailing ? <div className="sm:ml-auto">{trailing}</div> : null}
    </div>
  );
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const t = useTranslations("academicsAdmin.common");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span className="tabular">{t("showing", { from, to, total })}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label={t("previous")}>
          <ChevronLeft />
        </Button>
        <span className="tabular px-2">{t("page_of", { page, pages })}</span>
        <Button variant="ghost" size="icon-sm" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label={t("next")}>
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  const t = useTranslations("academicsAdmin.common");
  return (
    <div className="rounded-lg border" role="status" aria-label={t("loading")}>
      <div className="flex gap-4 border-b bg-muted/40 px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 border-b px-4 py-4 last:border-0">
          {Array.from({ length: cols }).map((_, i) => (
            <Skeleton key={i} className={cn("h-4 flex-1", i === 0 && "max-w-40")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Labelled form field with an accessible error message. */
export function Field({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required ? (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Props that wire an input to its <Field> error message. */
export function fieldAria(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  } as const;
}

/** Enrolled / capacity bar. */
export function CapacityMeter({ used, max, className }: { used: number; max: number; className?: string }) {
  const t = useTranslations("academicsAdmin.common");
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const tone = pct >= 100 ? "bg-destructive" : pct >= 85 ? "bg-warning" : "bg-primary";
  return (
    <div className={cn("min-w-24 space-y-1", className)}>
      <div className="tabular flex justify-between text-xs text-muted-foreground">
        <span>{t("seats", { used, max })}</span>
        {pct >= 100 ? <span className="font-medium text-destructive">{t("full")}</span> : null}
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={used}
        aria-label={t("capacity")}
      >
        <div className={cn("h-full rounded-full transition-[width]", tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Bordered surface for a list / table region. */
export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border bg-card", className)}>{children}</div>;
}
