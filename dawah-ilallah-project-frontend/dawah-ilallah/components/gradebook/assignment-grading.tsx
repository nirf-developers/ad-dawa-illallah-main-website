"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, Download, FileText, RefreshCw, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useAssignmentGrading, useBulkGrade, useReturnForRevision } from "@/lib/queries/gradebook";
import type { AssignmentGrading, CellStatus, GradingRosterRow } from "@/lib/api/gradebook";
import { StatusBadge, errorMessage, useFmt } from "./shared";

type Filter = "all" | "needs" | "graded" | "missing" | "returned";

const FILTER_MATCH: Record<Filter, (s: CellStatus) => boolean> = {
    all: () => true,
    needs: (s) => s === "pending" || s === "late",
    graded: (s) => s === "graded",
    missing: (s) => s === "missing" || s === "upcoming",
    returned: (s) => s === "returned",
};

function GradePanel({
    data,
    row,
    onSaved,
    onNext,
    hasNext,
    inputId,
}: {
    data: AssignmentGrading;
    row: GradingRosterRow;
    onSaved: () => void;
    onNext: () => void;
    hasNext: boolean;
    inputId: string;
}) {
    const t = useTranslations("gradebook.grading");
    const fmt = useFmt();
    const sub = row.submission!;
    const a = data.assignment;
    const max = Number(a.max_marks);
    const penalty = a.late_penalty_percent ? Number(a.late_penalty_percent) : 0;
    const [marks, setMarks] = useState(sub.marks_obtained ?? "");
    const [feedback, setFeedback] = useState(sub.feedback ?? "");
    const [revisionNote, setRevisionNote] = useState("");
    const [returning, setReturning] = useState(false);
    const bulk = useBulkGrade(a.id);
    const ret = useReturnForRevision(a.id);

    const n = marks.trim() === "" ? null : Number(marks);
    const invalid = n !== null && (Number.isNaN(n) || n < 0 || n > max);
    const finalPreview = n !== null && !invalid && row.is_late && penalty ? (n * (100 - penalty)) / 100 : n;
    const dirty = marks !== (sub.marks_obtained ?? "") || feedback !== (sub.feedback ?? "");

    const save = async (goNext: boolean) => {
        if (invalid) return;
        try {
            await bulk.mutateAsync([{ submission: sub.id, marks_obtained: n === null ? null : String(n), feedback }]);
            toast.success(t("saved"));
            onSaved();
            if (goNext) onNext();
        } catch (e) {
            toast.error(errorMessage(e, t("save_error")));
        }
    };

    const sendBack = async () => {
        try {
            await ret.mutateAsync({ id: sub.id, note: revisionNote });
            toast.success(t("returned_ok"));
            setReturning(false);
            onSaved();
        } catch (e) {
            toast.error(errorMessage(e, t("save_error")));
        }
    };

    return (
        <div className="space-y-5">
            <div className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-semibold">{row.student.full_name}</h2>
                        <p className="text-xs text-muted-foreground">
                            {t("submitted_at", { date: fmt.dateTime(sub.submitted_at) })}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {row.is_late ? <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">{t("late")}</span> : null}
                        <StatusBadge status={row.status} />
                    </div>
                </div>
                {sub.revision?.open ? (
                    <p className="mt-3 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
                        {t("revision_open", { date: fmt.date(sub.revision.requested_at) })}
                    </p>
                ) : sub.revision?.resubmitted_at ? (
                    <p className="mt-3 rounded-md bg-info-soft px-3 py-2 text-sm text-info">
                        {t("revision_resubmitted", { date: fmt.dateTime(sub.revision.resubmitted_at) })}
                    </p>
                ) : null}
                <div className="mt-4 space-y-3">
                    {sub.text_answer ? (
                        <div className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-3 text-sm leading-relaxed">
                            {sub.text_answer}
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">{t("no_text")}</p>
                    )}
                    {sub.attachment ? (
                        <Button variant="outline" size="sm" asChild>
                            <a href={sub.attachment.url} target="_blank" rel="noopener noreferrer">
                                <FileText className="size-4" aria-hidden />
                                <span className="max-w-56 truncate">{sub.attachment.original_filename}</span>
                                <Download className="size-4" aria-hidden />
                            </a>
                        </Button>
                    ) : null}
                </div>
            </div>

            {data.can_grade ? (
                <div className="space-y-4 rounded-xl border bg-card p-4">
                    <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                        <div className="space-y-1.5">
                            <Label htmlFor={inputId}>{t("marks")}</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id={inputId}
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    max={max}
                                    step="0.25"
                                    value={marks}
                                    onChange={(e) => setMarks(e.target.value)}
                                    aria-invalid={invalid}
                                    className="tabular-nums"
                                />
                                <span className="text-sm text-muted-foreground tabular-nums">/ {fmt.num(max, 2)}</span>
                            </div>
                            {invalid ? <p className="text-xs text-destructive">{t("marks_invalid", { max: fmt.num(max, 2) })}</p> : null}
                            {row.is_late && penalty && n !== null && !invalid ? (
                                <p className="text-xs text-warning">
                                    {t("penalty_preview", { penalty: fmt.num(penalty, 0), final: fmt.num(finalPreview, 2) })}
                                </p>
                            ) : null}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor={`${inputId}-fb`}>{t("feedback")}</Label>
                            <Textarea
                                id={`${inputId}-fb`}
                                value={feedback}
                                onChange={(e) => setFeedback(e.target.value)}
                                rows={4}
                                placeholder={t("feedback_placeholder")}
                            />
                        </div>
                    </div>
                    {returning ? (
                        <div className="space-y-2 rounded-md border bg-muted/40 p-3">
                            <Label htmlFor={`${inputId}-rev`}>{t("revision_note")}</Label>
                            <Textarea id={`${inputId}-rev`} value={revisionNote} onChange={(e) => setRevisionNote(e.target.value)} rows={3} />
                            <div className="flex gap-2">
                                <Button size="sm" onClick={sendBack} disabled={ret.isPending}>
                                    {t("send_back")}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setReturning(false)}>
                                    {t("cancel")}
                                </Button>
                            </div>
                        </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                        <Button onClick={() => save(true)} disabled={invalid || bulk.isPending || (!dirty && !hasNext)}>
                            {hasNext ? t("save_next") : t("save")}
                        </Button>
                        {hasNext ? (
                            <Button variant="outline" onClick={() => save(false)} disabled={invalid || bulk.isPending || !dirty}>
                                {t("save")}
                            </Button>
                        ) : null}
                        <Button variant="ghost" onClick={() => setReturning((r) => !r)} className="ms-auto">
                            <Undo2 className="size-4" aria-hidden /> {t("return_revision")}
                        </Button>
                    </div>
                </div>
            ) : (
                <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">{t("view_only")}</p>
            )}
        </div>
    );
}

export default function AssignmentGradingView({ assignmentId }: { assignmentId: number }) {
    const t = useTranslations("gradebook.grading");
    const fmt = useFmt();
    const params = useSearchParams();
    const { data, isLoading, isError, error, refetch } = useAssignmentGrading(assignmentId);
    const bulk = useBulkGrade(assignmentId);
    const [filter, setFilter] = useState<Filter>("needs");
    const [selectedStudent, setSelectedStudent] = useState<number | null>(null);
    const [checked, setChecked] = useState<Set<number>>(new Set());
    const [bulkMarks, setBulkMarks] = useState("");

    const roster = useMemo(() => data?.roster ?? [], [data]);
    const wantedSubmission = Number(params.get("submission")) || null;

    const list = useMemo(() => roster.filter((r) => FILTER_MATCH[filter](r.status)), [roster, filter]);
    const initialId = useMemo(() => {
        if (wantedSubmission) {
            const r = roster.find((x) => x.submission?.id === wantedSubmission);
            if (r) return r.student.id;
        }
        return null;
    }, [roster, wantedSubmission]);
    const activeId = selectedStudent ?? initialId ?? list.find((r) => r.submission)?.student.id ?? null;
    const active = roster.find((r) => r.student.id === activeId) ?? null;

    const idx = list.findIndex((r) => r.student.id === activeId);
    const step = useCallback(
        (dir: 1 | -1) => {
            if (list.length === 0) return;
            const next = list[(idx + dir + list.length) % list.length];
            setSelectedStudent(next.student.id);
        },
        [list, idx]
    );
    const nextUngraded = useCallback(() => {
        const start = idx < 0 ? 0 : idx + 1;
        const ordered = [...list.slice(start), ...list.slice(0, start)];
        const nxt = ordered.find((r) => r.student.id !== activeId && r.submission && (r.status === "pending" || r.status === "late"));
        if (nxt) setSelectedStudent(nxt.student.id);
        else step(1);
    }, [list, idx, activeId, step]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement;
            if (el.closest("input, textarea, select, [contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key === "j") step(1);
            else if (e.key === "k") step(-1);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [step]);

    if (isLoading) {
        return (
            <div className="grid gap-4 lg:grid-cols-[20rem_1fr]" aria-busy="true">
                <Skeleton className="h-96 rounded-xl" />
                <Skeleton className="h-96 rounded-xl" />
            </div>
        );
    }
    if ((error as { response?: { status?: number } } | null)?.response?.status === 403) return <Forbidden />;
    if (isError || !data) {
        return (
            <StateView
                tone="danger"
                icon={AlertCircle}
                title={t("error_title")}
                description={t("error_body")}
                actions={
                    <Button variant="outline" onClick={() => refetch()}>
                        <RefreshCw className="size-4" aria-hidden /> {t("retry")}
                    </Button>
                }
            />
        );
    }

    const a = data.assignment;
    const counts = {
        needs: roster.filter((r) => FILTER_MATCH.needs(r.status)).length,
        graded: roster.filter((r) => r.status === "graded").length,
        missing: roster.filter((r) => FILTER_MATCH.missing(r.status)).length,
        returned: roster.filter((r) => r.status === "returned").length,
    };
    const gradable = [...checked].filter((id) => roster.find((r) => r.student.id === id)?.submission);

    const applyBulk = async () => {
        const n = Number(bulkMarks);
        if (bulkMarks.trim() === "" || Number.isNaN(n) || n < 0 || n > Number(a.max_marks)) {
            toast.error(t("marks_invalid", { max: fmt.num(Number(a.max_marks), 2) }));
            return;
        }
        const grades = gradable.map((sid) => ({
            submission: roster.find((r) => r.student.id === sid)!.submission!.id,
            marks_obtained: String(n),
        }));
        try {
            await bulk.mutateAsync(grades);
            toast.success(t("bulk_done", { count: grades.length }));
            setChecked(new Set());
            setBulkMarks("");
        } catch (e) {
            toast.error(errorMessage(e, t("save_error")));
        }
    };

    return (
        <div className="space-y-4">
            <div>
                <Link href="/gradebook" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden /> {t("back")}
                </Link>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight">{a.title}</h1>
                <p className="text-sm text-muted-foreground">
                    {data.offering.course_title} · {t("due", { date: fmt.dateTime(a.due_at) })} · {t("out_of", { max: fmt.num(Number(a.max_marks), 2) })}
                    {a.late_penalty_percent ? ` · ${t("late_penalty", { value: fmt.num(Number(a.late_penalty_percent), 0) })}` : ""}
                </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[21rem_1fr]">
                <aside className="space-y-3" aria-label={t("students")}>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("filter")}>
                        {(["needs", "graded", "missing", "returned", "all"] as const).map((f) => (
                            <button
                                key={f}
                                type="button"
                                onClick={() => setFilter(f)}
                                aria-pressed={filter === f}
                                className={cn(
                                    "rounded-full border px-2.5 py-1 text-xs font-medium",
                                    filter === f ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent"
                                )}
                            >
                                {t(`filter_${f}`)}
                                {f !== "all" ? <span className="ms-1 tabular-nums opacity-80">{fmt.num(counts[f], 0)}</span> : null}
                            </button>
                        ))}
                    </div>

                    {data.can_grade && checked.size > 0 ? (
                        <div className="flex items-end gap-2 rounded-lg border bg-muted/40 p-2">
                            <div className="flex-1">
                                <Label htmlFor="bulk-marks" className="text-xs">
                                    {t("bulk_label", { count: gradable.length })}
                                </Label>
                                <Input
                                    id="bulk-marks"
                                    type="number"
                                    min={0}
                                    max={Number(a.max_marks)}
                                    value={bulkMarks}
                                    onChange={(e) => setBulkMarks(e.target.value)}
                                    className="h-8 tabular-nums"
                                />
                            </div>
                            <Button size="sm" onClick={applyBulk} disabled={bulk.isPending || gradable.length === 0}>
                                {t("apply")}
                            </Button>
                        </div>
                    ) : null}

                    {list.length === 0 ? (
                        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">{t("no_students")}</p>
                    ) : (
                        <ul className="max-h-[32rem] divide-y overflow-auto rounded-xl border bg-card">
                            {list.map((r) => (
                                <li
                                    key={r.student.id}
                                    className={cn("flex items-center gap-2 px-3 py-2", r.student.id === activeId && "bg-accent")}
                                >
                                    {data.can_grade && r.submission ? (
                                        <Checkbox
                                            aria-label={t("select_student", { name: r.student.full_name })}
                                            checked={checked.has(r.student.id)}
                                            onCheckedChange={(v) =>
                                                setChecked((prev) => {
                                                    const s = new Set(prev);
                                                    if (v) s.add(r.student.id);
                                                    else s.delete(r.student.id);
                                                    return s;
                                                })
                                            }
                                        />
                                    ) : (
                                        <span className="w-4" />
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedStudent(r.student.id)}
                                        aria-current={r.student.id === activeId}
                                        className="min-w-0 flex-1 text-start"
                                    >
                                        <span className="block truncate text-sm font-medium">{r.student.full_name}</span>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {r.status === "graded" ? `${fmt.num(r.final_marks, 2)} / ${fmt.num(Number(a.max_marks), 2)}` : "—"}
                                        </span>
                                    </button>
                                    <StatusBadge status={r.status} />
                                </li>
                            ))}
                        </ul>
                    )}
                </aside>

                <section aria-live="polite">
                    {active?.submission ? (
                        <>
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1">
                                    <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label={t("prev")} title="K">
                                        <ChevronLeft className="size-4 rtl:rotate-180" />
                                    </Button>
                                    <Button variant="outline" size="icon" onClick={() => step(1)} aria-label={t("next")} title="J">
                                        <ChevronRight className="size-4 rtl:rotate-180" />
                                    </Button>
                                    <span className="ms-2 text-xs text-muted-foreground">{t("shortcuts")}</span>
                                </div>
                                <Button variant="ghost" size="sm" onClick={nextUngraded}>
                                    {t("next_ungraded")}
                                </Button>
                            </div>
                            <GradePanel
                                key={`${active.submission.id}-${active.submission.graded_at}-${active.submission.revision?.resubmitted_at ?? ""}`}
                                data={data}
                                row={active}
                                onSaved={() => refetch()}
                                onNext={nextUngraded}
                                hasNext={list.length > 1}
                                inputId="marks-input"
                            />
                        </>
                    ) : active ? (
                        <StateView
                            icon={FileText}
                            title={t("no_submission_title", { name: active.student.full_name })}
                            description={t("no_submission_body")}
                        />
                    ) : (
                        <StateView icon={FileText} title={t("pick_title")} description={t("pick_body")} />
                    )}
                </section>
            </div>
        </div>
    );
}
