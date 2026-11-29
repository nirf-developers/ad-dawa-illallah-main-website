"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, Loader2, Save } from "lucide-react";

import type { Assignment, AssignmentType } from "@/lib/api/assignments";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MarkdownEditor } from "./markdown-editor";

export const ASSIGNMENT_TYPES: AssignmentType[] = ["homework", "ct", "quiz", "project"];

export type AssignmentFormValues = {
    title: string;
    description: string;
    type: AssignmentType;
    max_marks: string;
    /** `datetime-local` value (local time, no zone). */
    due_at: string;
    allow_late_submission: boolean;
    late_penalty_percent: string;
};

function initialValues(assignment: Assignment | null): AssignmentFormValues {
    if (!assignment) {
        return { title: "", description: "", type: "homework", max_marks: "100", due_at: "", allow_late_submission: true, late_penalty_percent: "0" };
    }
    return {
        title: assignment.title,
        description: assignment.description || "",
        type: assignment.type,
        max_marks: assignment.max_marks,
        due_at: assignment.due_at ? assignment.due_at.slice(0, 16) : "",
        allow_late_submission: assignment.allow_late_submission,
        late_penalty_percent: assignment.late_penalty_percent || "0",
    };
}

export function AssignmentForm({
    assignment,
    saving,
    onCancel,
    onSubmit,
}: {
    assignment: Assignment | null;
    saving: boolean;
    onCancel: () => void;
    onSubmit: (values: AssignmentFormValues) => void;
}) {
    const t = useTranslations("gradebook.staffAssessments");
    const [form, setForm] = useState<AssignmentFormValues>(() => initialValues(assignment));
    const set = <K extends keyof AssignmentFormValues>(key: K, value: AssignmentFormValues[K]) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    return (
        <form
            className="max-w-2xl space-y-5"
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit(form);
            }}
        >
            <div className="flex items-center gap-3">
                <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="gap-2">
                    <ChevronLeft className="h-4 w-4" aria-hidden /> {t("back")}
                </Button>
                <h2 className="text-lg font-semibold">{assignment ? t("assignment_form.edit_title") : t("assignment_form.new_title")}</h2>
            </div>

            <Card>
                <CardContent className="space-y-5 pt-6">
                    <div className="space-y-2">
                        <Label htmlFor="assignment-title">{t("form.title")} *</Label>
                        <Input
                            id="assignment-title"
                            required
                            value={form.title}
                            onChange={(e) => set("title", e.target.value)}
                            placeholder={t("assignment_form.title_placeholder")}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="assignment-type">{t("form.type")} *</Label>
                            <Select value={form.type} onValueChange={(v: AssignmentType) => set("type", v)}>
                                <SelectTrigger id="assignment-type" className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {ASSIGNMENT_TYPES.map((type) => (
                                        <SelectItem key={type} value={type}>{t(`assignment_types.${type}`)}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="assignment-due">{t("assignment_form.due")} *</Label>
                            <Input
                                id="assignment-due"
                                type="datetime-local"
                                required
                                value={form.due_at}
                                onChange={(e) => set("due_at", e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="assignment-max">{t("form.max_marks")} *</Label>
                        <Input
                            id="assignment-max"
                            type="number"
                            min={1}
                            required
                            className="tabular-nums md:w-1/2"
                            value={form.max_marks}
                            onChange={(e) => set("max_marks", e.target.value)}
                        />
                    </div>

                    <div className="space-y-3 rounded-lg border p-3">
                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="assignment-late"
                                checked={form.allow_late_submission}
                                onCheckedChange={(v) => set("allow_late_submission", Boolean(v))}
                            />
                            <Label htmlFor="assignment-late" className="cursor-pointer font-normal">{t("assignment_form.allow_late")}</Label>
                        </div>
                        {form.allow_late_submission && (
                            <div className="space-y-2 pl-6">
                                <Label htmlFor="assignment-penalty" className="text-xs">{t("assignment_form.late_penalty")}</Label>
                                <Input
                                    id="assignment-penalty"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="w-32 tabular-nums"
                                    value={form.late_penalty_percent}
                                    onChange={(e) => set("late_penalty_percent", e.target.value)}
                                />
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label>{t("assignment_form.description")}</Label>
                        <MarkdownEditor
                            value={form.description}
                            onChange={(v) => set("description", v)}
                            placeholder={t("assignment_form.description_placeholder")}
                        />
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={onCancel}>{t("cancel")}</Button>
                        <Button type="submit" disabled={saving || !form.title || !form.due_at || !form.max_marks} className="gap-2">
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                            {assignment ? t("assignment_form.update") : t("assignment_form.create")}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </form>
    );
}
