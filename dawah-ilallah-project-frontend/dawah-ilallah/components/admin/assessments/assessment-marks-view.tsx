"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Award, ChevronLeft, Loader2, Save, TrendingDown, TrendingUp, Users } from "lucide-react";

import type { Assessment, AssessmentResult } from "@/lib/api/assessments";
import type { Enrollment } from "@/lib/api/enrollments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getStudentIdNum, getStudentName } from "./helpers";
import { MarksInput } from "./marks-input";

type Entry = { marks: string; remarks: string };

export type MarksPayload = {
    assessment: number;
    enrollment: number;
    marks_obtained: string;
    remarks?: string;
};

function buildEntries(assessment: Assessment, enrollments: Enrollment[], results: AssessmentResult[]) {
    const map: Record<number, Entry> = {};
    enrollments.forEach((e) => {
        const existing = results.find((r) => r.enrollment === e.id && r.assessment === assessment.id);
        map[e.id] = { marks: existing?.marks_obtained ?? "", remarks: existing?.remarks ?? "" };
    });
    return map;
}

export function AssessmentMarksView({
    assessment,
    enrollments,
    results,
    saving,
    onBack,
    onSave,
}: {
    assessment: Assessment;
    enrollments: Enrollment[];
    results: AssessmentResult[];
    saving: boolean;
    onBack: () => void;
    onSave: (payloads: MarksPayload[]) => void;
}) {
    const t = useTranslations("gradebook.staffAssessments");
    const max = Number(assessment.max_marks) || 0;
    // The parent re-mounts this view (keyed) when the results load, so initial state is enough.
    const [entries, setEntries] = useState<Record<number, Entry>>(() => buildEntries(assessment, enrollments, results));

    const update = (id: number, patch: Partial<Entry>) =>
        setEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

    const stats = useMemo(() => {
        const values = Object.values(entries).filter((v) => v.marks !== "").map((v) => Number(v.marks));
        if (values.length === 0) return { entered: 0, avg: 0, highest: 0, lowest: 0 };
        return {
            entered: values.length,
            avg: values.reduce((a, b) => a + b, 0) / values.length,
            highest: Math.max(...values),
            lowest: Math.min(...values),
        };
    }, [entries]);

    const handleSave = () => {
        const invalid = Object.values(entries).some((v) => {
            if (v.marks === "") return false;
            const n = Number(v.marks);
            return Number.isNaN(n) || n < 0 || n > max;
        });
        if (invalid) {
            toast.error(t("marks.invalid", { max }));
            return;
        }
        onSave(
            Object.entries(entries)
                .filter(([, v]) => v.marks !== "")
                .map(([enrollmentId, v]) => ({
                    assessment: assessment.id,
                    enrollment: Number(enrollmentId),
                    marks_obtained: v.marks,
                    remarks: v.remarks || undefined,
                }))
        );
    };

    return (
        <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={onBack} className="shrink-0 gap-2">
                        <ChevronLeft className="h-4 w-4" aria-hidden /> {t("back")}
                    </Button>
                    <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold">{t("marks.title", { title: assessment.title })}</h2>
                        <p className="text-xs text-muted-foreground">{t("marks.subtitle", { max })}</p>
                    </div>
                </div>
                <Button onClick={handleSave} disabled={saving || enrollments.length === 0} className="shrink-0 gap-2">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                    {t("marks.save")}
                </Button>
            </div>

            <div className="flex shrink-0 items-center gap-4 overflow-x-auto border-b border-border/60 bg-muted/30 px-4 py-2.5 text-xs sm:px-6">
                <div className="flex shrink-0 items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary" aria-hidden />
                    <span className="font-semibold tabular-nums">{t("marks.entered", { entered: stats.entered, total: enrollments.length })}</span>
                </div>
                <div className="h-4 w-px bg-border" aria-hidden />
                <div className="flex shrink-0 items-center gap-1.5 text-success">
                    <Award className="h-3.5 w-3.5" aria-hidden />
                    <span className="font-semibold tabular-nums">{stats.highest}</span>
                    <span className="text-muted-foreground">{t("marks.highest")}</span>
                </div>
                <div className="h-4 w-px bg-border" aria-hidden />
                <div className="flex shrink-0 items-center gap-1.5 text-destructive">
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden />
                    <span className="font-semibold tabular-nums">{stats.lowest}</span>
                    <span className="text-muted-foreground">{t("marks.lowest")}</span>
                </div>
                <div className="h-4 w-px bg-border" aria-hidden />
                <div className="flex shrink-0 items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5 text-primary" aria-hidden />
                    <span className="font-semibold tabular-nums">{stats.avg.toFixed(1)}</span>
                    <span className="text-muted-foreground">{t("marks.average", { max })}</span>
                </div>
            </div>

            {enrollments.length === 0 ? (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted-foreground">
                    {t("marks.no_students")}
                </div>
            ) : (
                <div className="flex-1 overflow-auto px-4 py-4 sm:px-6">
                    <div className="overflow-x-auto rounded-lg border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-12">#</TableHead>
                                    <TableHead>{t("marks.col_student")}</TableHead>
                                    <TableHead className="w-40">{t("marks.col_marks", { max })}</TableHead>
                                    <TableHead className="min-w-48">{t("marks.col_remarks")}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {enrollments.map((enrollment, idx) => {
                                    const studentId = getStudentIdNum(enrollment);
                                    const name = getStudentName(enrollment) ?? t("student_fallback", { id: studentId ?? "?" });
                                    return (
                                        <TableRow key={enrollment.id}>
                                            <TableCell className="text-xs tabular-nums text-muted-foreground">{idx + 1}</TableCell>
                                            <TableCell>
                                                <p className="text-sm font-medium">{name}</p>
                                                <p className="font-mono text-[11px] text-muted-foreground">#{studentId}</p>
                                            </TableCell>
                                            <TableCell>
                                                <MarksInput
                                                    label={t("marks.marks_for", { name })}
                                                    value={entries[enrollment.id]?.marks || ""}
                                                    max={max}
                                                    onChange={(val) => update(enrollment.id, { marks: val })}
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Input
                                                    className="h-8 text-sm"
                                                    aria-label={t("marks.remarks_for", { name })}
                                                    placeholder={t("marks.remarks_placeholder")}
                                                    value={entries[enrollment.id]?.remarks || ""}
                                                    onChange={(e) => update(enrollment.id, { remarks: e.target.value })}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            )}
        </div>
    );
}
