"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, Calendar, CheckCheck, Clock, Loader2, RefreshCw, Save, Shield, UserCheck, Users, UserX } from "lucide-react";

import type { CourseOffering } from "@/lib/api/course-offerings";
import { listClassSessions, type ClassSession } from "@/lib/api/scheduling";
import { listEnrollments, type Enrollment, type StudentInfo } from "@/lib/api/enrollments";
import {
  createAttendance,
  listAttendance,
  updateAttendance,
  type AttendanceRecord,
  type AttendanceStatus,
} from "@/lib/api/attendance";
import { StateView } from "@/components/app-shell/state-view";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchInput } from "@/components/academics-admin/list-parts";
import { apiErrorMessage, initials, useAcademicFormat } from "@/components/academics-admin/utils";
import { cn } from "@/lib/utils";

type Cell = { record: AttendanceRecord | null; status: AttendanceStatus | null };
type Grid = Record<string, Cell>;
const key = (studentId: number, sessionId: number) => `${studentId}-${sessionId}`;

export const STATUS_META: Record<AttendanceStatus, { icon: typeof UserCheck; className: string; hotkey: string }> = {
  present: { icon: UserCheck, className: "bg-success-soft text-success", hotkey: "p" },
  absent: { icon: UserX, className: "bg-destructive-soft text-destructive", hotkey: "a" },
  late: { icon: Clock, className: "bg-warning-soft text-warning", hotkey: "l" },
  excused: { icon: Shield, className: "bg-info-soft text-info", hotkey: "e" },
};
const STATUSES = Object.keys(STATUS_META) as AttendanceStatus[];
const CYCLE: (AttendanceStatus | null)[] = [null, ...STATUSES];

function studentOf(e: Enrollment): { id: number; name: string; username: string } {
  if (typeof e.student === "object" && e.student !== null) {
    const s = e.student as StudentInfo;
    return { id: s.id, name: s.full_name || s.username, username: s.username };
  }
  const d = e.student_details;
  return { id: e.student as number, name: d?.full_name || d?.username || `#${e.student}`, username: d?.username ?? "" };
}

export function AttendanceSheet({ offering }: { offering: CourseOffering }) {
  const t = useTranslations("academicsAdmin.attendance");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();

  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [grid, setGrid] = useState<Grid>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [sessionsRes, enrollmentsRes] = await Promise.all([
        listClassSessions({ course_offering: offering.id, page_size: 1000, ordering: "session_date,start_time" }),
        listEnrollments({ course_offering: offering.id, page_size: 200 }),
      ]);
      const ss = sessionsRes?.results ?? [];
      const es = enrollmentsRes?.results ?? [];
      const records = (await Promise.all(ss.map((s) => listAttendance({ class_session: s.id, page_size: 1000 })))).flatMap(
        (r) => r?.results ?? []
      );
      const byKey = new Map(records.map((r) => [key(r.student, r.class_session), r]));
      const next: Grid = {};
      for (const e of es) {
        const sid = studentOf(e).id;
        for (const s of ss) {
          const rec = byKey.get(key(sid, s.id)) ?? null;
          next[key(sid, s.id)] = { record: rec, status: rec?.status ?? null };
        }
      }
      setSessions(ss);
      setEnrollments(es);
      setGrid(next);
      setDirty(new Set());
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [offering.id]);

  useEffect(() => {
    load();
  }, [load]);

  // Warn before leaving with unsaved marks.
  useEffect(() => {
    if (dirty.size === 0) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty.size]);

  const setCells = (updates: Record<string, AttendanceStatus | null>) => {
    const next = { ...grid };
    const nd = new Set(dirty);
    for (const [k, status] of Object.entries(updates)) {
      next[k] = { ...grid[k], status };
      if (status === (grid[k]?.record?.status ?? null)) nd.delete(k);
      else nd.add(k);
    }
    setGrid(next);
    setDirty(nd);
  };

  const cycleCell = (k: string) => {
    const i = CYCLE.indexOf(grid[k]?.status ?? null);
    setCells({ [k]: CYCLE[(i + 1) % CYCLE.length] });
  };

  const markSession = (sessionId: number, status: AttendanceStatus, onlyEmpty = false) => {
    const updates: Record<string, AttendanceStatus> = {};
    for (const e of enrollments) {
      const k = key(studentOf(e).id, sessionId);
      if (!onlyEmpty || !grid[k]?.status) updates[k] = status;
    }
    setCells(updates);
  };

  const onCellKey = (e: React.KeyboardEvent, k: string) => {
    const hit = STATUSES.find((s) => STATUS_META[s].hotkey === e.key.toLowerCase());
    if (hit) {
      e.preventDefault();
      setCells({ [k]: hit });
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      setCells({ [k]: null });
    }
  };

  const save = async () => {
    // Cleared cells (status null) are not sent, as before.
    const keys = Array.from(dirty).filter((k) => grid[k]?.status);
    if (keys.length === 0) return;
    setSaving(true);
    const results = await Promise.allSettled(
      keys.map((k) => {
        const cell = grid[k];
        const [studentId, sessionId] = k.split("-").map(Number);
        return cell.record?.id
          ? updateAttendance(cell.record.id, { status: cell.status! })
          : createAttendance({ class_session: sessionId, student: studentId, status: cell.status! });
      })
    );
    const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    if (failed.length === 0) toast.success(t("toast_saved", { count: keys.length }));
    else toast.error(apiErrorMessage(failed[0].reason, t("toast_failed", { count: failed.length })));
    setSaving(false);
    await load();
  };

  const stats = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { present: 0, absent: 0, late: 0, excused: 0 };
    let total = 0;
    for (const cell of Object.values(grid)) {
      total++;
      if (cell.status) c[cell.status]++;
    }
    const marked = c.present + c.absent + c.late + c.excused;
    return { ...c, total, marked, rate: marked ? Math.round(((c.present + c.late) / marked) * 100) : 0 };
  }, [grid]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments
      .map((e) => ({ enrollment: e, student: studentOf(e) }))
      .filter(({ student }) => !q || student.name.toLowerCase().includes(q) || student.username.toLowerCase().includes(q));
  }, [enrollments, search]);

  if (loading) return <Skeleton className="h-80 w-full rounded-lg" role="status" aria-label={tc("loading")} />;
  if (loadError)
    return (
      <StateView
        icon={AlertTriangle}
        tone="danger"
        title={t("error_load")}
        description={tc("error_hint")}
        actions={
          <Button variant="outline" onClick={load}>
            <RefreshCw aria-hidden /> {tc("retry")}
          </Button>
        }
      />
    );
  if (sessions.length === 0) return <StateView icon={Calendar} title={t("no_sessions_title")} description={t("no_sessions_body")} />;
  if (enrollments.length === 0) return <StateView icon={Users} title={t("no_students_title")} description={t("no_students_body")} />;

  const rateTone = (p: number) => (p >= 75 ? "text-success" : p >= 50 ? "text-warning" : "text-destructive");
  const barTone = (p: number) => (p >= 75 ? "bg-success" : p >= 50 ? "bg-warning" : "bg-destructive");

  return (
    <div className="space-y-4">
      {/* Summary */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label={t("summary")}>
        {STATUSES.map((s) => {
          const Icon = STATUS_META[s].icon;
          return (
            <div key={s} className="rounded-lg border bg-card p-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Icon className={cn("size-3.5", STATUS_META[s].className.split(" ")[1])} aria-hidden /> {t(`status_${s}`)}
              </dt>
              <dd className="tabular mt-1 text-xl font-semibold">{f.number(stats[s])}</dd>
            </div>
          );
        })}
        <div className="rounded-lg border bg-card p-3">
          <dt className="text-xs text-muted-foreground">{t("rate")}</dt>
          <dd className={cn("tabular mt-1 text-xl font-semibold", stats.marked && rateTone(stats.rate))}>{f.number(stats.rate)}%</dd>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <dt className="text-xs text-muted-foreground">{t("marked")}</dt>
          <dd className="tabular mt-1 text-xl font-semibold">
            {f.number(stats.marked)}/{f.number(stats.total)}
          </dd>
        </div>
      </dl>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onSearch={setSearch} label={t("search_label")} placeholder={t("search_placeholder")} />
        <p className="hidden text-xs text-muted-foreground lg:block">{t("keyboard_hint")}</p>
        <div className="ml-auto flex items-center gap-2">
          {dirty.size > 0 && (
            <span className="flex items-center gap-1 text-xs text-warning" role="status">
              <AlertTriangle className="size-3.5" aria-hidden /> {t("unsaved", { count: dirty.size })}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={load} disabled={saving}>
            <RefreshCw aria-hidden /> {tc("refresh")}
          </Button>
          <Button size="sm" onClick={save} disabled={saving || dirty.size === 0}>
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} {t("save")}
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className="overflow-auto rounded-lg border bg-card" style={{ maxHeight: "70vh" }}>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{t("grid_caption")}</caption>
          <thead className="sticky top-0 z-20 bg-muted">
            <tr>
              <th scope="col" className="sticky left-0 z-30 min-w-[200px] border-b border-r bg-muted px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
                {t("col_student")}
              </th>
              {sessions.map((s) => (
                <th key={s.id} scope="col" className="min-w-[68px] border-b border-r px-1 py-2 text-center">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold">{f.date(s.session_date, "short")}</span>
                    <span className="tabular text-[10px] text-muted-foreground">{f.time(s.start_time)}</span>
                    <button
                      type="button"
                      onClick={() => markSession(s.id, "present")}
                      className="inline-flex items-center gap-0.5 rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-medium text-success hover:opacity-80 focus-visible:outline-2 focus-visible:outline-ring"
                      aria-label={t("mark_all_present_for", { date: f.date(s.session_date) })}
                      title={t("mark_all_present")}
                    >
                      <CheckCheck className="size-3" aria-hidden /> {t("all")}
                    </button>
                  </div>
                </th>
              ))}
              <th scope="col" className="sticky right-0 z-30 min-w-[72px] border-b border-l bg-muted px-2 py-2 text-center text-xs font-semibold text-muted-foreground">
                {t("rate")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={sessions.length + 2} className="p-8 text-center text-sm text-muted-foreground">
                  {t("no_match")}
                </td>
              </tr>
            ) : (
              rows.map(({ enrollment, student }) => {
                let marked = 0;
                let attended = 0;
                for (const s of sessions) {
                  const st = grid[key(student.id, s.id)]?.status;
                  if (st) marked++;
                  if (st === "present" || st === "late") attended++;
                }
                const pct = marked ? Math.round((attended / marked) * 100) : 0;
                return (
                  <tr key={enrollment.id} className="group hover:bg-muted/40">
                    <th scope="row" className="sticky left-0 z-10 border-b border-r bg-card px-3 py-2 text-left font-normal group-hover:bg-muted">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary" aria-hidden>
                          {initials(student.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-[160px] truncate text-xs font-medium">{student.name}</p>
                          {student.username && <p className="truncate text-[10px] text-muted-foreground">{student.username}</p>}
                        </div>
                      </div>
                    </th>
                    {sessions.map((s) => {
                      const k = key(student.id, s.id);
                      const status = grid[k]?.status ?? null;
                      const meta = status ? STATUS_META[status] : null;
                      const Icon = meta?.icon;
                      const label = status ? t(`status_${status}`) : t("not_marked");
                      return (
                        <td key={s.id} className="border-b border-r p-0">
                          <button
                            type="button"
                            onClick={() => cycleCell(k)}
                            onKeyDown={(e) => onCellKey(e, k)}
                            aria-label={t("cell_label", { name: student.name, date: f.date(s.session_date), status: label })}
                            title={label}
                            className={cn(
                              "flex h-10 w-full items-center justify-center text-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                              meta ? meta.className : "hover:bg-muted",
                              dirty.has(k) && "ring-2 ring-inset ring-primary/50"
                            )}
                          >
                            {Icon ? (
                              <span className="flex flex-col items-center leading-none">
                                <Icon className="size-3" aria-hidden />
                                <span className="mt-0.5">{t(`short_${status}`)}</span>
                              </span>
                            ) : (
                              <span className="size-3 rounded border border-dashed border-muted-foreground/30" aria-hidden />
                            )}
                          </button>
                        </td>
                      );
                    })}
                    <td className="sticky right-0 z-10 border-b border-l bg-card px-2 py-2 text-center group-hover:bg-muted">
                      {marked ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <span className={cn("tabular text-xs font-bold", rateTone(pct))}>{f.number(pct)}%</span>
                          <span className="tabular text-[10px] text-muted-foreground">
                            {f.number(attended)}/{f.number(marked)}
                          </span>
                          <div className="h-1 w-10 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div className={cn("h-full rounded-full", barTone(pct))} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <ul className="flex flex-wrap gap-2 text-xs" aria-label={t("legend")}>
        {STATUSES.map((s) => {
          const Icon = STATUS_META[s].icon;
          return (
            <li key={s} className={cn("flex items-center gap-1 rounded-full px-2 py-0.5", STATUS_META[s].className)}>
              <Icon className="size-3" aria-hidden /> {t(`status_${s}`)}
              <kbd className="ml-1 rounded bg-background/60 px-1 font-mono text-[10px] uppercase">{STATUS_META[s].hotkey}</kbd>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
