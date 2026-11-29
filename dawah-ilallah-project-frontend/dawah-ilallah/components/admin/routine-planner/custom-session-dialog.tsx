"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { errorMessage } from "@/components/gradebook/shared";
import { CourseOffering } from "@/lib/api/course-offerings";
import { ClassSession, ClassType } from "@/lib/api/scheduling";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Loader2, Save, AlertTriangle } from "lucide-react";

interface CustomSessionDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offerings: CourseOffering[];
    defaultOfferingId?: number | null;
    isSaving: boolean;
    onSubmit: (payload: Partial<ClassSession>) => Promise<void>;
}

const emptyForm = {
    course_offering: "",
    session_date: "",
    start_time: "09:00",
    end_time: "10:00",
    topic: "",
    class_type: "lecture" as ClassType,
    location: "",
    notes: "",
};

function CustomSessionDialogBody({ onOpenChange, offerings, defaultOfferingId, isSaving, onSubmit }: Omit<CustomSessionDialogProps, "open">) {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const [form, setForm] = useState(() => ({ ...emptyForm, course_offering: defaultOfferingId ? String(defaultOfferingId) : "" }));
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        setError(null);
        if (!form.course_offering) {
            setError(t("errors.choose_course"));
            return;
        }
        if (!form.session_date) {
            setError(t("errors.choose_date"));
            return;
        }
        if (form.end_time <= form.start_time) {
            setError(t("errors.time_order"));
            return;
        }
        try {
            await onSubmit({
                course_offering: Number(form.course_offering),
                session_date: form.session_date,
                start_time: form.start_time + ":00",
                end_time: form.end_time + ":00",
                topic: form.topic,
                class_type: form.class_type,
                status: "scheduled",
                location: form.location || undefined,
                notes: form.notes || undefined,
            });
        } catch (e: unknown) {
            setError(errorMessage(e, t("errors.create_session")));
        }
    };

    return (
        <>
                <DialogHeader>
                    <DialogTitle>{t("custom_form.title")}</DialogTitle>
                    <DialogDescription>
                        {t("custom_form.description")}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {error && (
                        <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="custom-course">{t("field_course")} *</Label>
                        <Select value={form.course_offering} onValueChange={(v) => setForm({ ...form, course_offering: v })}>
                            <SelectTrigger id="custom-course" className="w-full"><SelectValue placeholder={t("choose_offering")} /></SelectTrigger>
                            <SelectContent>
                                {offerings.map((o) => (
                                    <SelectItem key={o.id} value={String(o.id)}>
                                        {o.course_name || t("unnamed")} — {t("section", { code: o.section_code })}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="custom-date">{t("col_date")} *</Label>
                            <Input id="custom-date" type="date" value={form.session_date} onChange={(e) => setForm({ ...form, session_date: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="custom-start">{t("field_start")}</Label>
                            <Input id="custom-start" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="custom-end">{t("field_end")}</Label>
                            <Input id="custom-end" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="custom-topic">{t("col_topic")} *</Label>
                        <Input id="custom-topic" placeholder={t("custom_form.topic_placeholder")} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="custom-type">{t("field_class_type")}</Label>
                            <Select value={form.class_type} onValueChange={(v: ClassType) => setForm({ ...form, class_type: v })}>
                                <SelectTrigger id="custom-type" className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="lecture">{t("session_types.lecture")}</SelectItem>
                                    <SelectItem value="exam">{t("session_types.exam")}</SelectItem>
                                    <SelectItem value="workshop">{t("session_types.workshop")}</SelectItem>
                                    <SelectItem value="other">{t("session_types.other")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="custom-location">{t("field_location")}</Label>
                            <Input id="custom-location" placeholder={t("custom_form.location_placeholder")} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="custom-notes">{t("custom_form.notes")}</Label>
                        <Textarea id="custom-notes" rows={2} placeholder={t("custom_form.notes_placeholder")} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
                    <Button onClick={handleSubmit} disabled={isSaving} className="gap-2">
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {t("custom_form.submit")}
                    </Button>
                </DialogFooter>
        </>
    );
}

/** The body mounts only while the dialog is open, so its state starts fresh from props each time. */
export function CustomSessionDialog(props: CustomSessionDialogProps) {
    return (
        <Dialog open={props.open} onOpenChange={props.onOpenChange}>
            <DialogContent className="sm:max-w-lg">{props.open && <CustomSessionDialogBody {...props} />}</DialogContent>
        </Dialog>
    );
}
