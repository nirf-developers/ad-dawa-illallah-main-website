"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Clock, Edit, MapPin, Plus, Sparkles, Trash2, Video, Youtube } from "lucide-react";

import type { RoutineSlot } from "@/lib/api/scheduling";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

const typeTone: Record<string, string> = {
    lecture: "bg-info-soft text-info",
    tutorial: "bg-accent text-accent-foreground",
    qa: "bg-warning-soft text-warning",
};

interface WeeklyGridProps {
    slots: RoutineSlot[];
    onAddSlot: (weekday: number) => void;
    onEditSlot: (slot: RoutineSlot) => void;
    onDeleteSlot: (slot: RoutineSlot) => void;
    onGenerateSlot: (slot: RoutineSlot) => void;
}

const iconButton =
    "flex h-7 w-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function WeeklyGrid({ slots, onAddSlot, onEditSlot, onDeleteSlot, onGenerateSlot }: WeeklyGridProps) {
    const t = useTranslations("academicsAdmin.routinePlanner");

    const byDay = useMemo(() => {
        const map: Record<number, RoutineSlot[]> = {};
        WEEKDAYS.forEach((d) => (map[d] = []));
        slots.forEach((s) => {
            (map[s.weekday] ??= []).push(s);
        });
        Object.values(map).forEach((arr) => arr.sort((a, b) => a.start_time.localeCompare(b.start_time)));
        return map;
    }, [slots]);

    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {WEEKDAYS.map((weekday) => {
                const day = t(`weekdays.${weekday}`);
                const daySlots = byDay[weekday];
                return (
                    <div key={weekday} className="flex min-h-[220px] flex-col rounded-xl border border-border/60 bg-card">
                        <div className="flex items-center justify-between rounded-t-xl border-b border-border/60 bg-muted/30 px-3 py-2.5">
                            <div>
                                <h3 className="text-xs font-semibold">{day}</h3>
                                <p className="text-[11px] tabular-nums text-muted-foreground">{t("classes_count", { count: daySlots.length })}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onAddSlot(weekday)}
                                className={cn(iconButton, "hover:text-foreground")}
                                title={t("add_on_day", { day })}
                                aria-label={t("add_on_day", { day })}
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-2 p-2">
                            {daySlots.length === 0 ? (
                                <button
                                    type="button"
                                    onClick={() => onAddSlot(weekday)}
                                    className="flex h-16 w-full items-center justify-center rounded-lg border border-dashed border-border/70 text-[11px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                                >
                                    {t("no_classes")}
                                </button>
                            ) : (
                                daySlots.map((slot) => (
                                    <div key={slot.id} className="group space-y-1.5 rounded-lg border border-border/60 bg-background p-2.5">
                                        <div className="flex items-start justify-between gap-1">
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-semibold">{slot.course_code || t("offering_fallback", { id: slot.course_offering })}</p>
                                                <p className="truncate text-[11px] text-muted-foreground">
                                                    {slot.course_title}
                                                    {slot.section_code ? ` · ${t("section", { code: slot.section_code })}` : ""}
                                                </p>
                                            </div>
                                            <Badge className={cn("shrink-0 text-[10px]", typeTone[slot.class_type])}>
                                                {t.has(`slot_types.${slot.class_type}`) ? t(`slot_types.${slot.class_type}`) : slot.class_type}
                                            </Badge>
                                        </div>

                                        <div className="flex items-center gap-1 text-[11px] tabular-nums text-muted-foreground">
                                            <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden />
                                            {slot.start_time?.slice(0, 5)}–{slot.end_time?.slice(0, 5)}
                                        </div>
                                        {slot.location && (
                                            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                                <MapPin className="h-2.5 w-2.5 shrink-0" aria-hidden /> <span className="truncate">{slot.location}</span>
                                            </div>
                                        )}
                                        {(slot.zoom_link || slot.youtube_link) && (
                                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                                {slot.zoom_link && <Video className="h-2.5 w-2.5" aria-label={t("has_zoom")} />}
                                                {slot.youtube_link && <Youtube className="h-2.5 w-2.5" aria-label={t("has_youtube")} />}
                                            </div>
                                        )}

                                        <div className="flex items-center gap-0.5 border-t border-border/50 pt-1 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                                            <button type="button" onClick={() => onGenerateSlot(slot)} className={cn(iconButton, "hover:text-primary")} title={t("generate_for_slot")} aria-label={t("generate_for_slot")}>
                                                <Sparkles className="h-3 w-3" />
                                            </button>
                                            <button type="button" onClick={() => onEditSlot(slot)} className={cn(iconButton, "hover:text-foreground")} title={t("edit_slot")} aria-label={t("edit_slot")}>
                                                <Edit className="h-3 w-3" />
                                            </button>
                                            <button type="button" onClick={() => onDeleteSlot(slot)} className={cn(iconButton, "hover:text-destructive")} title={t("delete_slot")} aria-label={t("delete_slot")}>
                                                <Trash2 className="h-3 w-3" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
