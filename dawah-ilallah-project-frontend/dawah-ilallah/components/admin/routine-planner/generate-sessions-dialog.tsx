"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { errorMessage } from "@/components/gradebook/shared";
import { CourseOffering } from "@/lib/api/course-offerings";
import { RoutineSlot, GenerateSessionsResult } from "@/lib/api/scheduling";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";

interface GenerateSessionsDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    slots: RoutineSlot[];
    offerings: CourseOffering[];
    defaultStart?: string;
    defaultEnd?: string;
    preselectedSlotId?: number | null;
    isGenerating: boolean;
    onGenerate: (payload: { start_date?: string; end_date?: string; slot_ids?: number[]; course_offering_ids?: number[]; weekdays?: number[]; overwrite?: boolean }) => Promise<GenerateSessionsResult | undefined>;
}

function GenerateSessionsDialogBody({ onOpenChange,
    slots,
    offerings,
    defaultStart,
    defaultEnd,
    preselectedSlotId,
    isGenerating,
    onGenerate,
}: Omit<GenerateSessionsDialogProps, "open">) {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const [startDate, setStartDate] = useState(defaultStart || "");
    const [endDate, setEndDate] = useState(defaultEnd || "");
    const [selectedSlotIds, setSelectedSlotIds] = useState<Set<number>>(() => (preselectedSlotId ? new Set([preselectedSlotId]) : new Set()));
    const [selectedOfferingIds, setSelectedOfferingIds] = useState<Set<number>>(new Set());
    const [selectedWeekdays, setSelectedWeekdays] = useState<Set<number>>(new Set());
    const [overwrite, setOverwrite] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<GenerateSessionsResult | null>(null);

    const toggle = (set: Set<number>, setter: (s: Set<number>) => void, value: number) => {
        const next = new Set(set);
        if (next.has(value)) next.delete(value);
        else next.add(value);
        setter(next);
    };

    const isSpecific = selectedSlotIds.size > 0 || selectedOfferingIds.size > 0 || selectedWeekdays.size > 0;

    const handleGenerate = async () => {
        setError(null);
        setResult(null);
        if (startDate && endDate && endDate < startDate) {
            setError(t("errors.date_order"));
            return;
        }
        try {
            const res = await onGenerate({
                start_date: startDate || undefined,
                end_date: endDate || undefined,
                slot_ids: selectedSlotIds.size > 0 ? Array.from(selectedSlotIds) : undefined,
                course_offering_ids: selectedOfferingIds.size > 0 ? Array.from(selectedOfferingIds) : undefined,
                weekdays: selectedWeekdays.size > 0 ? Array.from(selectedWeekdays) : undefined,
                overwrite,
            });
            if (res) setResult(res);
        } catch (e: unknown) {
            setError(errorMessage(e, t("errors.generate")));
        }
    };

    return (
        <>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" aria-hidden /> {t("generate_form.title")}</DialogTitle>
                    <DialogDescription>
                        {t.rich("generate_form.description", { strong: (chunks) => <strong>{chunks}</strong> })}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-5">
                    {error && (
                        <div role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}
                    {result && (
                        <div role="status" className="flex items-start gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-xs text-success">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>
                                {t("generate_form.result", { created: result.created_count, updated: result.updated_count, skipped: result.skipped_count })}
                            </span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label htmlFor="gen-start">{t("generate_form.start")}</Label>
                            <Input id="gen-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                            <p className="text-[11px] text-muted-foreground">{t("generate_form.start_hint")}</p>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="gen-end">{t("generate_form.end")}</Label>
                            <Input id="gen-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                            <p className="text-[11px] text-muted-foreground">{t("generate_form.end_hint")}</p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs uppercase tracking-wide text-muted-foreground">{t("generate_form.specific_slots")}</Label>
                        <div className="border rounded-lg max-h-32 overflow-y-auto divide-y">
                            {slots.length === 0 ? (
                                <p className="text-xs text-muted-foreground p-3">{t("generate_form.no_slots")}</p>
                            ) : (
                                slots.map((slot) => (
                                    <label key={slot.id} className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-accent/40">
                                        <Checkbox checked={selectedSlotIds.has(slot.id)} onCheckedChange={() => toggle(selectedSlotIds, setSelectedSlotIds, slot.id)} />
                                        <span className="tabular-nums">{t(`weekdays.${slot.weekday}`)} {slot.start_time?.slice(0, 5)}–{slot.end_time?.slice(0, 5)} · {slot.course_code || t("offering_fallback", { id: slot.course_offering })} {slot.section_code}</span>
                                    </label>
                                ))
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label className="text-xs uppercase tracking-wide text-muted-foreground">{t("generate_form.specific_courses")}</Label>
                            <div className="border rounded-lg max-h-32 overflow-y-auto divide-y">
                                {offerings.map((o) => (
                                    <label key={o.id} className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-accent/40">
                                        <Checkbox checked={selectedOfferingIds.has(o.id)} onCheckedChange={() => toggle(selectedOfferingIds, setSelectedOfferingIds, o.id)} />
                                        <span className="truncate">{o.course_name} — {o.section_code}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs uppercase tracking-wide text-muted-foreground">{t("generate_form.specific_weekdays")}</Label>
                            <div className="border rounded-lg p-2 grid grid-cols-2 gap-1">
                                {WEEKDAYS.map((i) => (
                                    <label key={i} className="flex items-center gap-2 px-1.5 py-1 text-xs cursor-pointer hover:bg-accent/40 rounded">
                                        <Checkbox checked={selectedWeekdays.has(i)} onCheckedChange={() => toggle(selectedWeekdays, setSelectedWeekdays, i)} />
                                        <span>{t(`weekdays_short.${i}`)}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                        <Checkbox checked={overwrite} onCheckedChange={(v) => setOverwrite(Boolean(v))} />
                        <span>{t("generate_form.overwrite")}</span>
                    </label>

                    <div className="text-xs font-medium px-3 py-2 rounded-lg bg-muted/50 text-muted-foreground">
                        {isSpecific ? t("generate_form.scope_partial") : t("generate_form.scope_all")}
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>{t("close")}</Button>
                    <Button onClick={handleGenerate} disabled={isGenerating} className="gap-2">
                        {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {t("generate")}
                    </Button>
                </DialogFooter>
        </>
    );
}

/** The body mounts only while the dialog is open, so its state starts fresh from props each time. */
export function GenerateSessionsDialog(props: GenerateSessionsDialogProps) {
    return (
        <Dialog open={props.open} onOpenChange={props.onOpenChange}>
            <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">{props.open && <GenerateSessionsDialogBody {...props} />}</DialogContent>
        </Dialog>
    );
}
