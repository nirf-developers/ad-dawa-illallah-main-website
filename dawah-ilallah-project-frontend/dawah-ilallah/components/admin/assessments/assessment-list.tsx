"use client";

import { useTranslations } from "next-intl";
import { Award, Calendar, ClipboardList, Edit, FileText, Plus, Trash2 } from "lucide-react";

import type { Assessment } from "@/lib/api/assessments";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { typeTone } from "./helpers";

export function AssessmentList({
    assessments,
    loading,
    subtitle,
    onCreate,
    onEdit,
    onDelete,
    onEnterMarks,
}: {
    assessments: Assessment[];
    loading: boolean;
    subtitle: string;
    onCreate: () => void;
    onEdit: (a: Assessment) => void;
    onDelete: (a: Assessment) => void;
    onEnterMarks: (a: Assessment) => void;
}) {
    const t = useTranslations("gradebook.staffAssessments");

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-lg font-semibold">{t("tab_assessments")}</h2>
                    <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
                </div>
                <Button onClick={onCreate} className="gap-2">
                    <Plus className="h-4 w-4" aria-hidden /> {t("list.new")}
                </Button>
            </div>

            {loading && assessments.length === 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
                </div>
            ) : assessments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-4 rounded-full bg-muted p-4">
                        <ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden />
                    </div>
                    <h3 className="mb-1 text-lg font-semibold">{t("list.empty_title")}</h3>
                    <p className="text-sm text-muted-foreground">{t("list.empty_body")}</p>
                </div>
            ) : (
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {assessments.map((assessment) => (
                        <li key={assessment.id}>
                            <Card className="h-full transition-shadow hover:shadow-md">
                                <CardContent className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold">{assessment.title}</h3>
                                            <Badge className={cn("mt-1 text-[11px]", typeTone[assessment.type])}>
                                                {t.has(`types.${assessment.type}`) ? t(`types.${assessment.type}`) : assessment.type}
                                            </Badge>
                                        </div>
                                        <div className="flex shrink-0 gap-1">
                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEnterMarks(assessment)} title={t("list.enter_marks")} aria-label={t("list.enter_marks")}>
                                                <FileText className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(assessment)} title={t("edit")} aria-label={t("edit")}>
                                                <Edit className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                onClick={() => onDelete(assessment)}
                                                title={t("delete")}
                                                aria-label={t("delete")}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>

                                    {assessment.description && (
                                        <p className="line-clamp-2 text-xs text-muted-foreground">{assessment.description}</p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1 tabular-nums">
                                            <Calendar className="h-3 w-3" aria-hidden /> {assessment.assessment_date}
                                        </span>
                                        <span className="flex items-center gap-1 tabular-nums">
                                            <Award className="h-3 w-3" aria-hidden /> {t("list.max", { max: assessment.max_marks })}
                                        </span>
                                        <span className="tabular-nums">{t("list.weight", { weight: assessment.weight_percent })}</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
