"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Calculator, CheckCircle2, Loader2, Megaphone } from "lucide-react";

import { errorMessage } from "@/components/gradebook/shared";
import { useConfirm } from "@/components/providers/confirm-provider";
import type { Enrollment } from "@/lib/api/enrollments";
import { cn } from "@/lib/utils";
import { useAssessmentStore } from "@/store/assessment-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getStudentName } from "./helpers";

const gradeTone = (grade: string) => {
    const g = (grade || "").toUpperCase();
    if (g.startsWith("A")) return "bg-success-soft text-success";
    if (g.startsWith("B")) return "bg-info-soft text-info";
    if (g.startsWith("C") || g.startsWith("D")) return "bg-warning-soft text-warning";
    if (g.startsWith("F")) return "bg-destructive-soft text-destructive";
    return "";
};

interface PublishResultsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offeringId: number;
    offeringLabel: string;
    enrollments: Enrollment[];
}

async function runStoreAction(action: () => Promise<void>) {
    await action();
    const storeError = useAssessmentStore.getState().error;
    if (storeError) throw new Error(storeError);
}

export function PublishResultsDialog({ open, onOpenChange, offeringId, offeringLabel, enrollments }: PublishResultsDialogProps) {
    const t = useTranslations("gradebook.staffAssessments.publish");
    const confirm = useConfirm();
    const { courseResults, isLoading, fetchCourseResults, calculateResults, publishResults } = useAssessmentStore();

    useEffect(() => {
        if (open && offeringId) fetchCourseResults({ course_offering: offeringId });
    }, [open, offeringId, fetchCourseResults]);

    const handleCalculate = async () => {
        try {
            await runStoreAction(() => calculateResults(offeringId));
            toast.success(t("calculated"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("calculate_error")));
        }
    };

    const handlePublish = async () => {
        const ok = await confirm({ title: t("confirm_title"), description: t("confirm_body"), confirmLabel: t("button") });
        if (!ok) return;
        try {
            await runStoreAction(() => publishResults(offeringId));
            toast.success(t("published"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("publish_error")));
        }
    };

    const allPublished = courseResults.length > 0 && courseResults.every((r) => r.published_at);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" aria-hidden /> {t("title")}</DialogTitle>
                    <DialogDescription>{t("description", { offering: offeringLabel })}</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-muted-foreground tabular-nums">
                            {courseResults.length === 0
                                ? t("none_yet")
                                : t("summary", { count: courseResults.length, published: allPublished ? "yes" : "no" })}
                        </p>
                        <Button variant="outline" size="sm" onClick={handleCalculate} disabled={isLoading} className="shrink-0 gap-2">
                            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Calculator className="h-3.5 w-3.5" aria-hidden />}
                            {t("calculate")}
                        </Button>
                    </div>

                    <div className="overflow-x-auto rounded-lg border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t("col_student")}</TableHead>
                                    <TableHead>{t("col_total")}</TableHead>
                                    <TableHead>{t("col_grade")}</TableHead>
                                    <TableHead>{t("col_status")}</TableHead>
                                    <TableHead>{t("col_published")}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {courseResults.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                                            {t("empty_hint")}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    courseResults.map((r) => {
                                        const enrollment = enrollments.find((e) => e.id === r.enrollment);
                                        const name = (enrollment && getStudentName(enrollment)) || t("enrollment_fallback", { id: r.enrollment });
                                        return (
                                            <TableRow key={r.id}>
                                                <TableCell className="text-sm font-medium">{name}</TableCell>
                                                <TableCell className="text-sm tabular-nums">{r.total_marks}</TableCell>
                                                <TableCell><Badge className={cn("text-xs", gradeTone(r.grade))}>{r.grade || "—"}</Badge></TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="text-xs">
                                                        {t.has(`result_status.${r.result_status}`) ? t(`result_status.${r.result_status}`) : r.result_status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {r.published_at ? (
                                                        <span className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="h-3 w-3" aria-hidden /> {t("state_published")}</span>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">{t("state_draft")}</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>{t("close")}</Button>
                    <Button onClick={handlePublish} disabled={isLoading || courseResults.length === 0} className="gap-2">
                        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Megaphone className="h-4 w-4" aria-hidden />}
                        {t("button")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
