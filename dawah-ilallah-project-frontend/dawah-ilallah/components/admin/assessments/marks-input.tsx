"use client";

import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { scoreTone } from "./helpers";

export function MarksInput({
    value,
    max,
    onChange,
    label,
}: {
    value: string;
    max: number;
    onChange: (value: string) => void;
    label?: string;
}) {
    const t = useTranslations("gradebook.staffAssessments");
    const numeric = value === "" ? null : Number(value);
    const valid = numeric !== null && !Number.isNaN(numeric);
    const outOfRange = valid && (numeric < 0 || numeric > max);
    const percent = valid && max > 0 ? Math.min(100, Math.max(0, (numeric / max) * 100)) : null;
    const tone = percent !== null ? scoreTone(percent) : null;

    const clampOnBlur = () => {
        if (!valid) return;
        const clamped = Math.min(max, Math.max(0, numeric));
        if (clamped !== numeric) onChange(String(clamped));
    };

    return (
        <div className="flex items-center gap-2">
            <div className="flex flex-col gap-1">
                <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={max}
                    step="0.5"
                    aria-label={label}
                    aria-invalid={outOfRange || undefined}
                    className="h-8 w-24 text-sm tabular-nums"
                    placeholder={`0–${max}`}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onBlur={clampOnBlur}
                />
                <span className={cn("text-[11px] leading-none tabular-nums", outOfRange ? "text-destructive" : "text-muted-foreground")}>
                    {t("out_of", { max })}
                </span>
            </div>
            {percent !== null && tone && (
                <div className="flex w-12 shrink-0 flex-col items-center gap-0.5">
                    <span className={cn("text-[11px] font-semibold tabular-nums", tone.text)}>{Math.round(percent)}%</span>
                    <div className="h-1 w-10 overflow-hidden rounded-full bg-muted">
                        <div className={cn("h-full rounded-full transition-all", tone.bar)} style={{ width: `${percent}%` }} />
                    </div>
                </div>
            )}
        </div>
    );
}
