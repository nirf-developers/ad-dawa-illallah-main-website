"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronRight, NotebookPen, RefreshCw } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { listAssignments, listSubmissions, type Assignment, type AssignmentSubmission } from "@/lib/api/assignments";
import { useMyBoard } from "@/lib/queries/gradebook";
import { StatusBadge, useFmt } from "@/components/gradebook/shared";
import type { CellStatus } from "@/lib/api/gradebook";

type Filter = "all" | "todo" | "submitted" | "graded" | "overdue";

function statusOf(a: Assignment, s: AssignmentSubmission | undefined): CellStatus {
    if (s?.revision?.open) return "returned";
    if (s) {
        if (s.marks_obtained !== null && s.marks_obtained !== undefined) return "graded";
        return s.is_late ? "late" : "pending";
    }
    return new Date(a.due_at).getTime() < Date.now() ? "missing" : "upcoming";
}

export default function StudentAllAssignmentsView() {
    const t = useTranslations("gradebook.assignments");
    const fmt = useFmt();
    const [filter, setFilter] = useState<Filter>("todo");
    const board = useMyBoard();

    const q = useQuery({
        queryKey: ["student", "assignments", "list"],
        queryFn: async () => {
            const [assignments, submissions] = await Promise.all([
                listAssignments({ page_size: 200, ordering: "due_at" }),
                listSubmissions({ page_size: 500 }),
            ]);
            return { assignments: assignments?.results ?? [], submissions: submissions?.results ?? [] };
        },
    });

    const courseName = useMemo(() => {
        const m = new Map<number, string>();
        board.data?.courses.forEach((c) => m.set(c.offering.id, c.offering.course_title));
        return m;
    }, [board.data]);

    const rows = useMemo(() => {
        const subs = new Map<number, AssignmentSubmission>();
        q.data?.submissions.forEach((s) => subs.set(s.assignment, s));
        return (q.data?.assignments ?? [])
            .map((a) => ({ a, s: subs.get(a.id), status: statusOf(a, subs.get(a.id)) }))
            .filter(({ status }) => {
                switch (filter) {
                    case "todo": return status === "upcoming" || status === "returned" || status === "missing";
                    case "submitted": return status === "pending" || status === "late";
                    case "graded": return status === "graded";
                    case "overdue": return status === "missing";
                    default: return true;
                }
            })
            .sort((x, y) =>
                filter === "graded" || filter === "all"
                    ? new Date(y.a.due_at).getTime() - new Date(x.a.due_at).getTime()
                    : new Date(x.a.due_at).getTime() - new Date(y.a.due_at).getTime()
            );
    }, [q.data, filter]);

    return (
        <div className="space-y-6">
            <PageHeader title={t("title")} description={t("subtitle")} />
            <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={filter}
                onValueChange={(v) => v && setFilter(v as Filter)}
                aria-label={t("filter")}
                className="flex-wrap"
            >
                {(["todo", "submitted", "graded", "overdue", "all"] as const).map((f) => (
                    <ToggleGroupItem key={f} value={f}>
                        {t(`filter_${f}`)}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>

            {q.isLoading ? (
                <div className="space-y-2" aria-busy="true">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-16 rounded-xl" />
                    ))}
                </div>
            ) : q.isError ? (
                <StateView
                    tone="danger"
                    icon={AlertCircle}
                    title={t("error_title")}
                    description={t("error_body")}
                    actions={
                        <Button variant="outline" onClick={() => q.refetch()}>
                            <RefreshCw className="size-4" aria-hidden /> {t("retry")}
                        </Button>
                    }
                />
            ) : rows.length === 0 ? (
                <StateView icon={NotebookPen} title={t("empty_title")} description={t(filter === "todo" ? "empty_todo" : "empty_body")} />
            ) : (
                <ul className="divide-y rounded-xl border bg-card">
                    {rows.map(({ a, s, status }) => (
                        <li key={a.id}>
                            <Link
                                href={`/assignments/${a.id}`}
                                className="flex items-center gap-3 px-4 py-3 hover:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">{a.title}</p>
                                    <p className="truncate text-xs text-muted-foreground">
                                        {courseName.get(a.course_offering) ?? "—"} · {t("due", { date: fmt.dateTime(a.due_at) })}
                                    </p>
                                </div>
                                {status === "graded" && s ? (
                                    <span className={cn("hidden text-sm font-medium tabular-nums sm:block")}>
                                        {fmt.num(Number(s.final_marks ?? s.marks_obtained), 2)} / {fmt.num(Number(a.max_marks), 2)}
                                    </span>
                                ) : null}
                                <StatusBadge status={status} />
                                <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" aria-hidden />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
