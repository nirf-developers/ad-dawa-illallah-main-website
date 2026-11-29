"use client";

import { useCallback, useEffect, useState } from "react";
import { useFormatter } from "next-intl";

type ErrorData = Record<string, unknown> | string | undefined;

function responseData(err: unknown): ErrorData {
  return (err as { response?: { data?: ErrorData } })?.response?.data;
}

function firstText(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (Array.isArray(value)) return firstText(value[0]);
  if (typeof value === "object") return firstText(Object.values(value as Record<string, unknown>)[0]);
  return String(value);
}

/**
 * A readable message from an API error: `detail`, `non_field_errors`, the
 * first field error, or the given fallback. Network errors use the fallback.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const data = responseData(err);
  if (!data) return fallback;
  if (typeof data === "string") return data.length < 300 ? data : fallback;
  return (
    firstText(data.detail) ??
    firstText(data.non_field_errors) ??
    firstText(Object.values(data)[0]) ??
    fallback
  );
}

/** Field-level errors from a DRF 400 response, keyed by field name. */
export function apiFieldErrors(err: unknown): Record<string, string> {
  const data = responseData(err);
  const out: Record<string, string> = {};
  if (!data || typeof data !== "object") return out;
  for (const [key, value] of Object.entries(data)) {
    if (key === "detail" || key === "non_field_errors") continue;
    const text = firstText(value);
    if (text) out[key] = text;
  }
  return out;
}

export function initials(name?: string | null): string {
  if (!name) return "?";
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}

/** `value` after it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

/** YYYY-MM-DD in local time. */
export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parses "YYYY-MM-DD" as a local date (not UTC midnight). */
export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/** Locale-aware date / time formatting for academics screens. */
export function useAcademicFormat() {
  const format = useFormatter();

  const date = useCallback(
    (value?: string | null, style: "medium" | "short" = "medium") => {
      const d = parseDate(value);
      if (!d) return "—";
      return style === "short"
        ? format.dateTime(d, { month: "short", day: "numeric" })
        : format.dateTime(d, { year: "numeric", month: "short", day: "numeric" });
    },
    [format]
  );

  const weekdayDate = useCallback(
    (value?: string | null) => {
      const d = parseDate(value);
      if (!d) return "—";
      return format.dateTime(d, { weekday: "short", month: "short", day: "numeric" });
    },
    [format]
  );

  const time = useCallback(
    (value?: string | null) => {
      if (!value) return "—";
      const [h, m] = value.split(":").map(Number);
      const d = new Date(2000, 0, 1, h || 0, m || 0);
      return format.dateTime(d, { hour: "numeric", minute: "2-digit" });
    },
    [format]
  );

  const range = useCallback(
    (from?: string | null, to?: string | null) => `${date(from)} – ${date(to)}`,
    [date]
  );

  const number = useCallback((n: number) => format.number(n), [format]);

  return { date, weekdayDate, time, range, number };
}
