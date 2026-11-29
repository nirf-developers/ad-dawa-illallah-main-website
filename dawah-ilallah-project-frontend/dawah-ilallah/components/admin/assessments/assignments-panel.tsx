"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Award, Calendar, ClipboardList, Clock, Edit, FileText, Plus, Trash2 } from "lucide-react";

import { errorMessage } from "@/components/gradebook/shared";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Link } from "@/i18n/navigation";
import type { Assignment } from "@/lib/api/assignments";
import { cn } from "@/lib/utils";
import { useAssignmentStore } from "@/store/assignment-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AssignmentForm, type AssignmentFormValues } from "./assignment-form";
import { typeTone } from "./helpers";

export function AssignmentsPanel({ offeringId }: { offeringId: number }) {
    const t = useTranslations("gradebook.staffAssessments");
    const format = useFormatter();
    const confirm = useConfirm();
    const { assignments, isLoading, fetchAssignments, addAssignment, editAssignment, removeAssignment } = useAssignmentStore();

    const [editing, setEditing] = useState<Assignment | null | undefined>(undefined); // undefined = list view

    useEffect(() => {
        fetchAssignments(offeringId);
    }, [offeringId, fetchAssignments]);

    const handleSave = async (values: AssignmentFormValues) => {
        // Payload shape is unchanged from the original form.
        const payload = {
            course_offering: offeringId,
            title: values.title,
            description: values.description,
            type: values.type,
            max_marks: values.max_marks,
            due_at: values.due_at ? new Date(values.due_at).toISOString() : "",
            allow_late_submission: values.allow_late_submission,
            late_penalty_percent: values.allow_late_submission ? values.late_penalty_percent : undefined,
        };
        try {
            if (editing) {
                await editAssignment(editing.id, payload);
                toast.success(t("toast.assignment_updated"));
            } else {
                await addAssignment(payload);
                toast.success(t("toast.assignment_created"));
            }
            setEditing(undefined);
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.save_assignment")));
        }
    };

    const handleDelete = async (assignment: Assignment) => {
        const ok = await confirm({
            title: t("assignment_delete_title"),
            description: t("assignment_delete_body"),
            confirmLabel: t("delete"),
            destructive: true,
        });
        if (!ok) return;
        try {
            await removeAssignment(assignment.id);
            toast.success(t("toast.assignment_deleted"));
        } catch (e: unknown) {
            toast.error(errorMessage(e, t("errors.delete_assignment")));
        }
    };

    if (editing !== undefined) {
        return (
            <AssignmentForm
                key={editing?.id ?? "new"}
                assignment={editing}
                saving={isLoading}
                onCancel={() => setEditing(undefined)}
                onSubmit={handleSave}
            />
        );
    }

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{t("tab_assignments")}</h2>
                <Button onClick={() => setEditing(null)} className="gap-2">
                    <Plus className="h-4 w-4" aria-hidden /> {t("assignment_list.new")}
                </Button>
            </div>

            {isLoading && assignments.length === 0 ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
                </div>
            ) : assignments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-4 rounded-full bg-muted p-4"><ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden /></div>
                    <h3 className="mb-1 text-lg font-semibold">{t("assignment_list.empty_title")}</h3>
                    <p className="text-sm text-muted-foreground">{t("assignment_list.empty_body")}</p>
                </div>
            ) : (
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {assignments.map((assignment) => (
                        <li key={assignment.id}>
                            <Card className="h-full transition-shadow hover:shadow-md">
                                <CardContent className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold">{assignment.title}</h3>
                                            <Badge className={cn("mt-1 text-[11px]", typeTone[assignment.type])}>
                                                {t.has(`assignment_types.${assignment.type}`) ? t(`assignment_types.${assignment.type}`) : assignment.type}
                                            </Badge>
                                        </div>
                                        <div className="flex shrink-0 gap-1">
                                            <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                                <Link href={`/gradebook/assignments/${assignment.id}`} title={t("assignment_list.grade")} aria-label={t("assignment_list.grade")}>
                                                    <FileText className="h-3.5 w-3.5" />
                                                </Link>
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(assignment)} title={t("edit")} aria-label={t("edit")}>
                                                <Edit className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(assignment)} title={t("delete")} aria-label={t("delete")}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>

                                    {assignment.description && <p className="line-clamp-2 text-xs text-muted-foreground">{assignment.description}</p>}

                                    <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1 tabular-nums">
                                            <Calendar className="h-3 w-3" aria-hidden />
                                            {t("assignment_list.due", {
                                                date: format.dateTime(new Date(assignment.due_at), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
                                            })}
                                        </span>
                                        <span className="flex items-center gap-1 tabular-nums">
                                            <Award className="h-3 w-3" aria-hidden /> {t("list.max", { max: assignment.max_marks })}
                                        </span>
                                    </div>
                                    {assignment.allow_late_submission && (
                                        <p className="flex items-center gap-1 text-[11px] text-warning">
                                            <Clock className="h-3 w-3" aria-hidden />
                                            {t("assignment_list.late_allowed", { penalty: assignment.late_penalty_percent || 0 })}
                                        </p>
                                    )}
                                </CardContent>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
