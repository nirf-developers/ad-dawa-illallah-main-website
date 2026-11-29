"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Download, RefreshCw, ScrollText, Search } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { downloadOfferingCsv, type GradeCell, type MatrixColumn } from "@/lib/api/gradebook";
import { useCourseResultActions, useGradebookOfferings, useOfferingMatrix } from "@/lib/queries/gradebook";
import { KindLabel, STATUS_TONE, errorMessage, percentTone, useFmt } from "./shared";

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
        </div>
    );
}

function Cell({ cell, col, canGrade }: { cell: GradeCell; col: MatrixColumn; canGrade: boolean }) {
    const t = useTranslations("gradebook");
    const fmt = useFmt();
    const text =
        cell.status === "graded" ? fmt.num(cell.score, 1) : t(`status.${cell.status}`);
    const inner = (
        <span
            className={cn(
                "inline-flex min-w-12 justify-center rounded-md px-2 py-1 text-xs font-medium tabular-nums",
                STATUS_TONE[cell.status]
            )}
            title={cell.status === "graded" ? fmt.pct(cell.percent) : undefined}
        >
            {text}
            {cell.is_late && cell.status === "graded" ? <span className="ms-1" aria-label={t("status.late")}>*</span> : null}
        </span>
    );
    if (col.kind === "assignment" && canGrade && cell.submission_id) {
        return (
            <Link
                href={`/gradebook/assignments/${col.id}?submission=${cell.submission_id}`}
                className="rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            >
                {inner}
            </Link>
        );
    }
    return inner;
}

export default function StaffGradebook() {
    const t = useTranslations("gradebook.staff");
    const tc = useTranslations("gradebook");
    const fmt = useFmt();
    const confirm = useConfirm();
    const offerings = useGradebookOfferings();
    const [offeringId, setOfferingId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [exporting, setExporting] = useState(false);

    const effective = offeringId ?? offerings.data?.[0]?.id ?? null;
    const matrix = useOfferingMatrix(effective);
    const actions = useCourseResultActions(effective ?? 0);

    const rows = useMemo(() => {
        const q = search.trim().toLowerCase();
        const all = matrix.data?.rows ?? [];
        return q
            ? all.filter((r) => r.student.full_name.toLowerCase().includes(q) || r.student.username.toLowerCase().includes(q))
            : all;
    }, [matrix.data, search]);

    const exportCsv = async () => {
        if (!effective) return;
        setExporting(true);
        try {
            await downloadOfferingCsv(effective);
        } catch (e) {
            toast.error(errorMessage(e, t("export_error")));
        } finally {
            setExporting(false);
        }
    };

    const runAction = async (kind: "calculate" | "publish") => {
        const ok = await confirm({
            title: t(`${kind}_confirm_title`),
            description: t(`${kind}_confirm_body`),
            confirmLabel: t(kind),
        });
        if (!ok) return;
        try {
            const res = await actions[kind].mutateAsync();
            toast.success(res.message);
        } catch (e) {
            toast.error(errorMessage(e, t("action_error")));
        }
    };

    const header = (
        <PageHeader
            title={t("title")}
            description={t("subtitle")}
            actions={
                matrix.data ? (
                    <>
                        <Button variant="outline" size="sm" onClick={exportCsv} disabled={exporting}>
                            <Download className="size-4" aria-hidden /> {t("export_csv")}
                        </Button>
                        {matrix.data.can_grade ? (
                            <>
                                <Button variant="outline" size="sm" onClick={() => runAction("calculate")} disabled={actions.calculate.isPending}>
                                    {t("calculate")}
                                </Button>
                                <Button size="sm" onClick={() => runAction("publish")} disabled={actions.publish.isPending}>
                                    {t("publish")}
                                </Button>
                            </>
                        ) : null}
                    </>
                ) : null
            }
        />
    );

    if (offerings.isLoading) {
        return (
            <div className="space-y-6" aria-busy="true">
                {header}
                <Skeleton className="h-96 rounded-xl" />
            </div>
        );
    }
    if (offerings.isError) {
        return (
            <StateView
                tone="danger"
                icon={AlertCircle}
                title={t("error_title")}
                description={t("error_body")}
                actions={
                    <Button variant="outline" onClick={() => offerings.refetch()}>
                        <RefreshCw className="size-4" aria-hidden /> {tc("common.retry")}
                    </Button>
                }
            />
        );
    }
    if (!offerings.data?.length) {
        return (
            <div className="space-y-6">
                {header}
                <StateView icon={ScrollText} title={t("empty_title")} description={t("empty_body")} />
            </div>
        );
    }

    const m = matrix.data;
    return (
        <div className="space-y-5">
            {header}
            <div className="flex flex-wrap items-center gap-3">
                <select
                    aria-label={t("pick_offering")}
                    value={effective ?? ""}
                    onChange={(e) => setOfferingId(Number(e.target.value))}
                    className="h-9 max-w-80 rounded-md border bg-background px-3 text-sm"
                >
                    {offerings.data.map((o) => (
                        <option key={o.id} value={o.id}>
                            {o.course_title}
                            {o.section_code ? ` · ${o.section_code}` : ""} — {o.term}
                        </option>
                    ))}
                </select>
                <div className="relative">
                    <Search className="pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t("search")}
                        aria-label={t("search")}
                        className="h-9 w-56 ps-8"
                    />
                </div>
            </div>

            {matrix.isLoading ? (
                <Skeleton className="h-96 rounded-xl" aria-busy="true" />
            ) : matrix.isError || !m ? (
                <StateView
                    tone="danger"
                    icon={AlertCircle}
                    title={t("error_title")}
                    description={t("error_body")}
                    actions={
                        <Button variant="outline" onClick={() => matrix.refetch()}>
                            <RefreshCw className="size-4" aria-hidden /> {tc("common.retry")}
                        </Button>
                    }
                />
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                        <Stat label={t("stat_students")} value={fmt.num(m.stats.students, 0)} />
                        <Stat label={t("stat_average")} value={fmt.pct(m.stats.average_percent)} />
                        <Stat label={t("stat_needs_grading")} value={fmt.num(m.stats.needs_grading, 0)} />
                        <Stat label={t("stat_missing")} value={fmt.num(m.stats.missing_total, 0)} />
                    </div>

                    {m.columns.length === 0 ? (
                        <StateView icon={ScrollText} title={t("no_items_title")} description={t("no_items_body")} />
                    ) : rows.length === 0 ? (
                        <StateView icon={Search} title={t("no_students_title")} description={t("no_students_body")} />
                    ) : (
                        <div className="overflow-auto rounded-xl border bg-card" tabIndex={0} aria-label={t("matrix_label")}>
                            <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
                                <thead>
                                    <tr>
                                        <th
                                            scope="col"
                                            className="sticky start-0 top-0 z-20 min-w-48 border-b border-e bg-card px-3 py-2 text-start text-xs font-medium text-muted-foreground"
                                        >
                                            {t("col_student")}
                                        </th>
                                        {m.columns.map((c) => (
                                            <th
                                                key={c.key}
                                                scope="col"
                                                className="sticky top-0 z-10 min-w-28 border-b bg-card px-3 py-2 text-start align-bottom"
                                            >
                                                {c.kind === "assignment" && m.can_grade ? (
                                                    <Link href={`/gradebook/assignments/${c.id}`} className="font-medium hover:underline">
                                                        {c.title}
                                                    </Link>
                                                ) : (
                                                    <span className="font-medium">{c.title}</span>
                                                )}
                                                <span className="mt-0.5 flex items-center gap-1.5 text-xs font-normal">
                                                    <KindLabel kind={c.kind} />
                                                </span>
                                                <span className="block text-xs font-normal text-muted-foreground tabular-nums">
                                                    / {fmt.num(c.max_marks, 1)}
                                                    {c.effective_weight ? ` · ${fmt.num(c.effective_weight, 0)}%` : ""}
                                                </span>
                                            </th>
                                        ))}
                                        <th scope="col" className="sticky top-0 z-10 min-w-24 border-b border-s bg-card px-3 py-2 text-start text-xs font-medium text-muted-foreground">
                                            {t("col_total")}
                                        </th>
                                        <th scope="col" className="sticky top-0 z-10 min-w-16 border-b bg-card px-3 py-2 text-start text-xs font-medium text-muted-foreground">
                                            {t("col_rank")}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => (
                                        <tr key={r.student.id} className="group">
                                            <th
                                                scope="row"
                                                className="sticky start-0 z-10 border-b border-e bg-card px-3 py-2 text-start font-medium group-hover:bg-muted"
                                            >
                                                {r.student.full_name}
                                                <span className="block text-xs font-normal text-muted-foreground">@{r.student.username}</span>
                                            </th>
                                            {m.columns.map((c) => (
                                                <td key={c.key} className="border-b px-3 py-2 group-hover:bg-muted/60">
                                                    <Cell cell={r.cells[c.key]} col={c} canGrade={m.can_grade} />
                                                </td>
                                            ))}
                                            <td className="border-b border-s px-3 py-2 tabular-nums group-hover:bg-muted/60">
                                                <span className={cn("font-semibold", percentTone(r.total.percent))}>
                                                    {fmt.pct(r.total.percent)}
                                                </span>
                                                <span className="ms-1.5 text-xs text-muted-foreground">{r.total.letter ?? ""}</span>
                                            </td>
                                            <td className="border-b px-3 py-2 tabular-nums text-muted-foreground group-hover:bg-muted/60">
                                                {r.rank ? fmt.num(r.rank, 0) : "—"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <th scope="row" className="sticky start-0 z-10 border-e bg-muted px-3 py-2 text-start text-xs font-medium text-muted-foreground">
                                            {t("class_average")}
                                        </th>
                                        {m.columns.map((c) => (
                                            <td key={c.key} className="bg-muted px-3 py-2 text-xs tabular-nums text-muted-foreground">
                                                {fmt.pct(c.stats.average_percent)}
                                            </td>
                                        ))}
                                        <td className="border-s bg-muted px-3 py-2 text-xs font-medium tabular-nums">
                                            {fmt.pct(m.stats.average_percent)}
                                        </td>
                                        <td className="bg-muted" />
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                    <p className="text-xs text-muted-foreground">{t("legend")}</p>
                </>
            )}
        </div>
    );
}
