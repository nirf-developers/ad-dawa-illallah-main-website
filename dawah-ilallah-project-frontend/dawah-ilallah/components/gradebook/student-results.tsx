"use client";

import { Fragment, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ChevronDown, ChevronRight, Medal, Printer, RefreshCw, Trophy } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useMyBoard } from "@/lib/queries/gradebook";
import type { CellStatus, ItemKind, MyCourse, MyItem } from "@/lib/api/gradebook";
import { KindLabel, PercentBar, StatusBadge, percentTone, useFmt } from "./shared";

type KindFilter = "all" | ItemKind;
type StatusFilter = "all" | CellStatus;

function itemHref(item: MyItem): string | null {
    if (item.kind === "assignment") return `/assignments/${item.id}`;
    if (item.kind === "exam") return `/exams/${item.id}/result`;
    return null;
}

function Sparkline({ values, label }: { values: number[]; label: string }) {
    if (values.length < 2) return null;
    const w = 96;
    const h = 28;
    const pts = values.map((v, i) => {
        const x = (i / (values.length - 1)) * (w - 4) + 2;
        const y = h - 2 - (Math.max(0, Math.min(100, v)) / 100) * (h - 4);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="text-primary">
            <polyline points={pts.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
    );
}

function SummaryTile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
    return (
        <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
            {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
    );
}

function ItemRow({ item, pass }: { item: MyItem; pass: number }) {
    const t = useTranslations("gradebook");
    const fmt = useFmt();
    const [open, setOpen] = useState(false);
    const href = itemHref(item);
    const hasDetail = Boolean(item.feedback) || item.class_average_percent !== null || item.is_late;
    const shown = item.status === "graded";

    return (
        <Fragment>
            <tr className="border-t align-middle">
                <td className="px-3 py-2.5">
                    <div className="flex items-start gap-1">
                        {hasDetail ? (
                            <button
                                type="button"
                                onClick={() => setOpen((o) => !o)}
                                aria-expanded={open}
                                aria-label={t("results.toggle_details")}
                                className="mt-0.5 rounded p-0.5 text-muted-foreground hover:bg-accent print:hidden"
                            >
                                {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                            </button>
                        ) : (
                            <span className="w-5 print:hidden" />
                        )}
                        <div className="min-w-0">
                            {href ? (
                                <Link href={href} className="font-medium text-foreground hover:underline">
                                    {item.title}
                                </Link>
                            ) : (
                                <span className="font-medium text-foreground">{item.title}</span>
                            )}
                            <div className="mt-0.5">
                                <KindLabel kind={item.kind} />
                            </div>
                        </div>
                    </div>
                </td>
                <td className="hidden px-3 py-2.5 text-sm text-muted-foreground sm:table-cell">{fmt.date(item.due)}</td>
                <td className="px-3 py-2.5 text-sm tabular-nums">
                    {shown ? `${fmt.num(item.score, 2)} / ${fmt.num(item.max_marks, 2)}` : `— / ${fmt.num(item.max_marks, 2)}`}
                </td>
                <td className={cn("hidden px-3 py-2.5 text-sm font-medium tabular-nums md:table-cell", shown && percentTone(item.percent, pass))}>
                    {shown ? fmt.pct(item.percent) : "—"}
                </td>
                <td className="px-3 py-2.5">
                    <StatusBadge status={item.status} />
                </td>
            </tr>
            {open ? (
                <tr className="bg-muted/40">
                    <td colSpan={5} className="px-3 py-3 pl-9 text-sm">
                        <div className="space-y-1.5">
                            {item.is_late ? <p className="text-warning">{t("results.late_note")}</p> : null}
                            {item.raw_score !== null && item.score !== null && item.raw_score !== item.score ? (
                                <p className="text-muted-foreground">
                                    {t("results.penalty_note", { raw: fmt.num(item.raw_score, 2), final: fmt.num(item.score, 2) })}
                                </p>
                            ) : null}
                            {item.class_average_percent !== null ? (
                                <p className="text-muted-foreground">
                                    {t("results.class_average", { value: fmt.pct(item.class_average_percent) })}
                                </p>
                            ) : null}
                            {item.feedback ? (
                                <blockquote className="border-s-2 border-primary/40 ps-3 text-foreground">{item.feedback}</blockquote>
                            ) : null}
                        </div>
                    </td>
                </tr>
            ) : null}
        </Fragment>
    );
}

function CourseCard({
    course,
    pass,
    kind,
    status,
}: {
    course: MyCourse;
    pass: number;
    kind: KindFilter;
    status: StatusFilter;
}) {
    const t = useTranslations("gradebook");
    const fmt = useFmt();
    const items = course.items.filter((i) => (kind === "all" || i.kind === kind) && (status === "all" || i.status === status));
    const trend = useMemo(
        () =>
            course.items
                .filter((i) => i.status === "graded" && i.percent !== null)
                .sort((a, b) => new Date(a.due ?? 0).getTime() - new Date(b.due ?? 0).getTime())
                .map((i) => i.percent as number),
        [course.items]
    );
    const o = course.offering;
    const total = course.total;

    return (
        <section className="rounded-xl border bg-card break-inside-avoid" aria-labelledby={`course-${course.enrollment_id}`}>
            <header className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <h2 id={`course-${course.enrollment_id}`} className="text-base font-semibold text-foreground">
                        {o.course_title}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {[o.course_code, o.section_code, o.term].filter(Boolean).join(" · ")}
                    </p>
                    {course.published_result ? (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
                            <Trophy className="size-3.5" aria-hidden />
                            {t("results.final_published", {
                                grade: course.published_result.grade,
                                marks: fmt.num(course.published_result.total_marks, 1),
                            })}
                        </p>
                    ) : null}
                </div>
                <div className="flex items-center gap-5">
                    <Sparkline values={trend} label={t("results.trend")} />
                    <div className="text-end">
                        <p className={cn("text-2xl font-semibold tabular-nums", percentTone(total.percent, pass))}>
                            {fmt.pct(total.percent)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {total.letter ?? "—"}
                            {course.rank ? ` · ${t("results.rank_of", { rank: course.rank, size: course.class_size })}` : ""}
                        </p>
                    </div>
                </div>
            </header>
            <div className="px-4 pb-3">
                <PercentBar value={total.percent} />
                <p className="mt-1.5 text-xs text-muted-foreground">
                    {t("results.completed_weight", { value: fmt.num(total.completed_weight, 0) })}
                    {course.class_average_percent !== null
                        ? ` · ${t("results.class_average", { value: fmt.pct(course.class_average_percent) })}`
                        : ""}
                </p>
            </div>
            {items.length === 0 ? (
                <p className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
                    {course.items.length === 0 ? t("results.no_items") : t("results.no_match")}
                </p>
            ) : (
                <div className="overflow-x-auto border-t">
                    <table className="w-full text-start text-sm">
                        <thead>
                            <tr className="text-xs text-muted-foreground">
                                <th scope="col" className="px-3 py-2 text-start font-medium">{t("results.col_item")}</th>
                                <th scope="col" className="hidden px-3 py-2 text-start font-medium sm:table-cell">{t("results.col_due")}</th>
                                <th scope="col" className="px-3 py-2 text-start font-medium">{t("results.col_marks")}</th>
                                <th scope="col" className="hidden px-3 py-2 text-start font-medium md:table-cell">%</th>
                                <th scope="col" className="px-3 py-2 text-start font-medium">{t("results.col_status")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((i) => (
                                <ItemRow key={i.key} item={i} pass={pass} />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

export default function StudentResults() {
    const t = useTranslations("gradebook");
    const fmt = useFmt();
    const { data, isLoading, isError, refetch, isFetching } = useMyBoard();
    const [kind, setKind] = useState<KindFilter>("all");
    const [status, setStatus] = useState<StatusFilter>("all");
    const [course, setCourse] = useState<number | "all">("all");

    const header = (
        <PageHeader
            className="print:hidden"
            title={t("results.title")}
            description={t("results.subtitle")}
            actions={
                <Button variant="outline" size="sm" onClick={() => window.print()} disabled={!data}>
                    <Printer className="size-4" aria-hidden /> {t("results.print")}
                </Button>
            }
        />
    );

    if (isLoading) {
        return (
            <div className="space-y-6" aria-busy="true">
                {header}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-24 rounded-xl" />
                    ))}
                </div>
                <Skeleton className="h-64 rounded-xl" />
            </div>
        );
    }
    if (isError || !data) {
        return (
            <StateView
                tone="danger"
                icon={AlertCircle}
                title={t("results.error_title")}
                description={t("results.error_body")}
                actions={
                    <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                        <RefreshCw className="size-4" aria-hidden /> {t("common.retry")}
                    </Button>
                }
            />
        );
    }
    if (data.courses.length === 0) {
        return (
            <div className="space-y-6">
                {header}
                <StateView
                    icon={Trophy}
                    title={t("results.empty_title")}
                    description={t("results.empty_body")}
                    actions={
                        <Button asChild>
                            <Link href="/course">{t("results.browse_courses")}</Link>
                        </Button>
                    }
                />
            </div>
        );
    }

    const s = data.summary;
    const visible = data.courses.filter((c) => course === "all" || c.enrollment_id === course);
    const bestRank = data.courses.reduce<number | null>(
        (acc, c) => (c.rank !== null && (acc === null || c.rank < acc) ? c.rank : acc),
        null
    );

    return (
        <div className="space-y-6">
            {header}
            <h1 className="hidden text-xl font-semibold print:block">{t("results.title")}</h1>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <SummaryTile
                    label={t("results.overall")}
                    value={fmt.pct(s.overall_percent)}
                    hint={s.letter ? t("results.letter_gpa", { letter: s.letter, gpa: fmt.num(s.gpa, 2) }) : t("results.no_grades_yet")}
                />
                <SummaryTile
                    label={t("results.best_rank")}
                    value={
                        bestRank ? (
                            <span className="inline-flex items-center gap-1.5">
                                <Medal className="size-5 text-warning" aria-hidden /> {fmt.num(bestRank, 0)}
                            </span>
                        ) : (
                            "—"
                        )
                    }
                    hint={t("results.courses_count", { count: s.courses })}
                />
                <SummaryTile
                    label={t("results.graded_pending")}
                    value={`${fmt.num(s.items_graded, 0)} / ${fmt.num(s.items_pending, 0)}`}
                    hint={t("results.graded_pending_hint")}
                />
                <SummaryTile
                    label={t("results.on_time")}
                    value={fmt.pct(s.on_time_rate)}
                    hint={t("results.missing_count", { count: s.items_missing })}
                />
            </div>

            <div className="flex flex-wrap items-center gap-3 print:hidden">
                <select
                    value={String(course)}
                    onChange={(e) => setCourse(e.target.value === "all" ? "all" : Number(e.target.value))}
                    aria-label={t("results.filter_course")}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">{t("results.all_courses")}</option>
                    {data.courses.map((c) => (
                        <option key={c.enrollment_id} value={c.enrollment_id}>
                            {c.offering.course_title}
                        </option>
                    ))}
                </select>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={kind}
                    onValueChange={(v) => setKind((v || "all") as KindFilter)}
                    aria-label={t("results.filter_type")}
                    className="flex-wrap"
                >
                    {(["all", "assignment", "exam", "assessment"] as const).map((k) => (
                        <ToggleGroupItem key={k} value={k}>
                            {k === "all" ? t("results.all") : t(`kind.${k}`)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StatusFilter)}
                    aria-label={t("results.filter_status")}
                    className="h-9 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="all">{t("results.all_statuses")}</option>
                    {(["graded", "pending", "late", "returned", "missing", "upcoming"] as const).map((k) => (
                        <option key={k} value={k}>
                            {t(`status.${k}`)}
                        </option>
                    ))}
                </select>
            </div>

            <div className="space-y-5">
                {visible.map((c) => (
                    <CourseCard key={c.enrollment_id} course={c} pass={data.pass_percent} kind={kind} status={status} />
                ))}
            </div>

            <p className="text-xs text-muted-foreground">{t("results.rule_note")}</p>
        </div>
    );
}
