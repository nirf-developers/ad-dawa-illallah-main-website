"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { errorMessage } from "@/components/gradebook/shared";
import { CourseOffering } from "@/lib/api/course-offerings";
import { RoutineSlot, RoutineClassType } from "@/lib/api/scheduling";
import { WEEKDAYS } from "./weekly-grid";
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Loader2, Save, AlertTriangle } from "lucide-react";

interface SlotFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    offerings: CourseOffering[];
    editingSlot: RoutineSlot | null;
    defaultWeekday?: number;
    isSaving: boolean;
    onSubmit: (payload: Partial<RoutineSlot>) => Promise<void>;
}

const emptyForm = {
    course_offering: "",
    weekday: "0",
    start_time: "09:00",
    end_time: "10:00",
    class_type: "lecture" as RoutineClassType,
    location: "",
    zoom_link: "",
    youtube_link: "",
};

function SlotFormDialogBody({ onOpenChange, offerings, editingSlot, defaultWeekday, isSaving, onSubmit }: Omit<SlotFormDialogProps, "open">) {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const [form, setForm] = useState(() =>
        editingSlot
            ? {
                  course_offering: String(editingSlot.course_offering),
                  weekday: String(editingSlot.weekday),
                  start_time: editingSlot.start_time?.slice(0, 5) || "09:00",
                  end_time: editingSlot.end_time?.slice(0, 5) || "10:00",
                  class_type: editingSlot.class_type,
                  location: editingSlot.location || "",
                  zoom_link: editingSlot.zoom_link || "",
                  youtube_link: editingSlot.youtube_link || "",
              }
            : { ...emptyForm, weekday: defaultWeekday !== undefined ? String(defaultWeekday) : "0" }
    );
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async () => {
        setError(null);
        if (!form.course_offering) {
            setError(t("errors.choose_course"));
            return;
        }
        if (form.end_time <= form.start_time) {
            setError(t("errors.time_order"));
            return;
        }
        try {
            await onSubmit({
                course_offering: Number(form.course_offering),
                weekday: Number(form.weekday),
                start_time: form.start_time + ":00",
                end_time: form.end_time + ":00",
                class_type: form.class_type,
                location: form.location || undefined,
                zoom_link: form.zoom_link || undefined,
                youtube_link: form.youtube_link || undefined,
            });
        } catch (e: unknown) {
            setError(errorMessage(e, t("errors.save_slot")));
        }
    };

    return (
        <>
                <DialogHeader>
                    <DialogTitle>{editingSlot ? t("slot_form.edit_title") : t("slot_form.add_title")}</DialogTitle>
                    <DialogDescription>
                        {t("slot_form.description")}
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
                        <Label htmlFor="slot-course">{t("field_course")} *</Label>
                        <Select value={form.course_offering} onValueChange={(v) => setForm({ ...form, course_offering: v })}>
                            <SelectTrigger id="slot-course" className="w-full"><SelectValue placeholder={t("choose_offering")} /></SelectTrigger>
                            <SelectContent>
                                {offerings.map((o) => (
                                    <SelectItem key={o.id} value={String(o.id)}>
                                        {o.course_name || t("unnamed")} — {t("section", { code: o.section_code })}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="slot-weekday">{t("slot_form.weekday")} *</Label>
                            <Select value={form.weekday} onValueChange={(v) => setForm({ ...form, weekday: v })}>
                                <SelectTrigger id="slot-weekday" className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {WEEKDAYS.map((i) => (
                                        <SelectItem key={i} value={String(i)}>{t(`weekdays.${i}`)}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="slot-type">{t("field_class_type")}</Label>
                            <Select value={form.class_type} onValueChange={(v: RoutineClassType) => setForm({ ...form, class_type: v })}>
                                <SelectTrigger id="slot-type" className="w-full"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="lecture">{t("slot_types.lecture")}</SelectItem>
                                    <SelectItem value="tutorial">{t("slot_types.tutorial")}</SelectItem>
                                    <SelectItem value="qa">{t("slot_types.qa")}</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="slot-start">{t("field_start")} *</Label>
                            <Input id="slot-start" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="slot-end">{t("field_end")} *</Label>
                            <Input id="slot-end" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="slot-location">{t("field_location")}</Label>
                        <Input id="slot-location" placeholder={t("location_placeholder")} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="slot-zoom">{t("field_zoom")}</Label>
                            <Input id="slot-zoom" type="url" placeholder={t("optional")} value={form.zoom_link} onChange={(e) => setForm({ ...form, zoom_link: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="slot-youtube">{t("field_youtube")}</Label>
                            <Input id="slot-youtube" type="url" placeholder={t("optional")} value={form.youtube_link} onChange={(e) => setForm({ ...form, youtube_link: e.target.value })} />
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
                    <Button onClick={handleSubmit} disabled={isSaving} className="gap-2">
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {editingSlot ? t("slot_form.update") : t("slot_form.add")}
                    </Button>
                </DialogFooter>
        </>
    );
}

/** The body mounts only while the dialog is open, so its state starts fresh from props each time. */
export function SlotFormDialog(props: SlotFormDialogProps) {
    return (
        <Dialog open={props.open} onOpenChange={props.onOpenChange}>
            <DialogContent className="sm:max-w-lg">{props.open && <SlotFormDialogBody {...props} />}</DialogContent>
        </Dialog>
    );
}
