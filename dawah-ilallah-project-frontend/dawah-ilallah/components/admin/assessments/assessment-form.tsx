"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, Info, Loader2, Save } from "lucide-react";

import type { Assessment, AssessmentType } from "@/lib/api/assessments";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MarkdownEditor } from "./markdown-editor";

export const ASSESSMENT_TYPES: AssessmentType[] = ["ct", "oral", "midterm", "final"];

export type AssessmentFormValues = {
    title: string;
    description: string;
    type: AssessmentType;
    assessment_date: string;
    max_marks: string;
    weight_percent: string;
};

function initialValues(assessment: Assessment | null): AssessmentFormValues {
    if (!assessment) {
        return { title: "", description: "", type: "ct", assessment_date: "", max_marks: "100", weight_percent: "0" };
    }
    return {
        title: assessment.title,
        description: assessment.description || "",
        type: assessment.type,
        assessment_date: assessment.assessment_date,
        max_marks: assessment.max_marks,
        weight_percent: assessment.weight_percent,
    };
}

export function AssessmentForm({
    assessment,
    saving,
    onCancel,
    onSubmit,
}: {
    assessment: Assessment | null;
    saving: boolean;
    onCancel: () => void;
    onSubmit: (values: AssessmentFormValues) => void;
}) {
    const t = useTranslations("gradebook.staffAssessments");
    const [form, setForm] = useState<AssessmentFormValues>(() => initialValues(assessment));
    const set = <K extends keyof AssessmentFormValues>(key: K, value: AssessmentFormValues[K]) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <form
                className="mx-auto max-w-2xl space-y-5"
                onSubmit={(e) => {
                    e.preventDefault();
                    onSubmit(form);
                }}
            >
                <div className="flex items-center gap-3">
                    <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="gap-2">
                        <ChevronLeft className="h-4 w-4" aria-hidden /> {t("back")}
                    </Button>
                    <h2 className="text-lg font-semibold">{assessment ? t("form.edit_title") : t("form.new_title")}</h2>
                </div>

                <Card>
                    <CardContent className="space-y-5 pt-6">
                        <div className="space-y-2">
                            <Label htmlFor="assessment-title">{t("form.title")} *</Label>
                            <Input
                                id="assessment-title"
                                required
                                value={form.title}
                                onChange={(e) => set("title", e.target.value)}
                                placeholder={t("form.title_placeholder")}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="assessment-type">{t("form.type")} *</Label>
                                <Select value={form.type} onValueChange={(val: AssessmentType) => set("type", val)}>
                                    <SelectTrigger id="assessment-type" className="w-full"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        {ASSESSMENT_TYPES.map((type) => (
                                            <SelectItem key={type} value={type}>{t(`types.${type}`)}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="assessment-date">{t("form.date")} *</Label>
                                <Input
                                    id="assessment-date"
                                    type="date"
                                    required
                                    value={form.assessment_date}
                                    onChange={(e) => set("assessment_date", e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="assessment-max">{t("form.max_marks")} *</Label>
                                <Input
                                    id="assessment-max"
                                    type="number"
                                    min={1}
                                    required
                                    className="tabular-nums"
                                    aria-describedby="assessment-max-hint"
                                    value={form.max_marks}
                                    onChange={(e) => set("max_marks", e.target.value)}
                                />
                                <p id="assessment-max-hint" className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <Info className="h-3 w-3 shrink-0" aria-hidden />
                                    {t("form.max_marks_hint")}
                                </p>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="assessment-weight">{t("form.weight")}</Label>
                                <Input
                                    id="assessment-weight"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="tabular-nums"
                                    value={form.weight_percent}
                                    onChange={(e) => set("weight_percent", e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>{t("form.description")}</Label>
                            <MarkdownEditor
                                value={form.description}
                                onChange={(val) => set("description", val)}
                                placeholder={t("form.description_placeholder")}
                            />
                        </div>

                        <div className="flex flex-wrap gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={onCancel}>{t("cancel")}</Button>
                            <Button
                                type="submit"
                                disabled={saving || !form.title || !form.assessment_date || !form.max_marks}
                                className="gap-2"
                            >
                                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                                {assessment ? t("form.update") : t("form.create")}
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </form>
        </div>
    );
}
