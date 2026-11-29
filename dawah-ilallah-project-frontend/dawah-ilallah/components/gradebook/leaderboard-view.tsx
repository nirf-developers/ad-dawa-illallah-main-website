"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Info, RefreshCw, Trophy } from "lucide-react";
import { toast } from "sonner";

import { cn, safeImageSrc } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import {
    useGradebookOfferings,
    useLeaderboard,
    useLeaderboardPreference,
    useMyBoard,
    useSetLeaderboardPreference,
} from "@/lib/queries/gradebook";
import type { Leaderboard, LeaderboardEntry, LeaderboardPeriod, LeaderboardScope } from "@/lib/api/gradebook";
import { errorMessage, useFmt } from "./shared";

function initials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join("");
}

function BreakdownPopover({ entry, scoring }: { entry: LeaderboardEntry; scoring: Leaderboard["scoring"] }) {
    const t = useTranslations("gradebook.leaderboard");
    const fmt = useFmt();
    const b = entry.breakdown;
    const rows: [string, string][] = [
        [t("bd_graded", { items: fmt.num(b.graded_items, 0) }), fmt.num(b.graded_points, 1)],
        [t("bd_on_time", { count: fmt.num(b.on_time_submissions, 0) }), fmt.num(b.on_time_bonus, 1)],
        [t("bd_attendance", { rate: fmt.pct(b.attendance_rate) }), fmt.num(b.attendance_bonus, 1)],
    ];
    return (
        <Popover>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    aria-label={t("breakdown_for", { name: entry.name })}
                    className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                    <Info className="size-4" aria-hidden />
                </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 text-sm">
                <p className="mb-2 font-medium">{t("breakdown")}</p>
                <dl className="space-y-1.5">
                    {rows.map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-3">
                            <dt className="text-muted-foreground">{k}</dt>
                            <dd className="font-medium tabular-nums">{v}</dd>
                        </div>
                    ))}
                    <div className="flex justify-between gap-3 border-t pt-1.5">
                        <dt className="font-medium">{t("points")}</dt>
                        <dd className="font-semibold tabular-nums">{fmt.num(entry.score, 1)}</dd>
                    </div>
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                    {t("scoring_note", {
                        per: fmt.num(scoring.points_per_percent * 100, 0),
                        bonus: fmt.num(scoring.on_time_bonus, 0),
                        att: fmt.num(scoring.attendance_bonus_max, 0),
                    })}
                </p>
            </PopoverContent>
        </Popover>
    );
}

function Person({ entry, size = "md" }: { entry: LeaderboardEntry; size?: "md" | "lg" }) {
    const t = useTranslations("gradebook.leaderboard");
    return (
        <span className="flex min-w-0 items-center gap-2.5">
            <Avatar className={size === "lg" ? "size-14" : "size-8"}>
                {safeImageSrc(entry.avatar) ? <AvatarImage src={safeImageSrc(entry.avatar)} alt="" /> : null}
                <AvatarFallback className="text-xs">{entry.anonymous ? "?" : initials(entry.name)}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
                <span className="block truncate font-medium text-foreground">
                    {entry.anonymous ? t("anonymous") : entry.name}
                    {entry.is_me ? <span className="ms-1.5 text-xs font-normal text-primary">({t("you")})</span> : null}
                </span>
                {entry.hidden_by_choice && !entry.anonymous ? (
                    <span className="block text-xs text-muted-foreground">{t("hidden_to_peers")}</span>
                ) : null}
            </span>
        </span>
    );
}

const PODIUM_TONE = ["bg-warning-soft text-warning", "bg-muted text-muted-foreground", "bg-accent text-accent-foreground"];

function Podium({ entries, scoring }: { entries: LeaderboardEntry[]; scoring: Leaderboard["scoring"] }) {
    const t = useTranslations("gradebook.leaderboard");
    const fmt = useFmt();
    const top = entries.filter((e) => e.rank !== null && e.rank <= 3).slice(0, 3);
    if (top.length === 0) return null;
    return (
        <ol className="grid gap-3 sm:grid-cols-3" aria-label={t("podium")}>
            {top.map((e, idx) => (
                <li
                    key={`${e.rank}-${e.name}-${idx}`}
                    className={cn(
                        "flex flex-col items-center rounded-xl border bg-card p-5 text-center",
                        e.is_me && "ring-2 ring-primary"
                    )}
                >
                    <span
                        className={cn(
                            "mb-3 flex size-8 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                            PODIUM_TONE[Math.min((e.rank ?? 3) - 1, 2)]
                        )}
                    >
                        {fmt.num(e.rank, 0)}
                    </span>
                    <Person entry={e} size="lg" />
                    <p className="mt-3 text-2xl font-semibold tabular-nums">{fmt.num(e.score, 1)}</p>
                    <p className="text-xs text-muted-foreground">{t("points")}</p>
                    <BreakdownPopover entry={e} scoring={scoring} />
                </li>
            ))}
        </ol>
    );
}

export default function LeaderboardView() {
    const t = useTranslations("gradebook.leaderboard");
    const fmt = useFmt();
    const isLearner = useAuthStore((s) => s.hasPermission("LEARNER_ACCESS"));
    const [scope, setScope] = useState<LeaderboardScope>("institution");
    const [period, setPeriod] = useState<LeaderboardPeriod>("all");
    const [offeringId, setOfferingId] = useState<number | null>(null);

    const mine = useMyBoard(isLearner);
    const staffOfferings = useGradebookOfferings(!isLearner);
    const pref = useLeaderboardPreference(isLearner);
    const setPref = useSetLeaderboardPreference();

    const offeringOptions = useMemo(() => {
        if (isLearner) return (mine.data?.courses ?? []).map((c) => c.offering);
        return staffOfferings.data ?? [];
    }, [isLearner, mine.data, staffOfferings.data]);

    const effectiveOffering = offeringId ?? offeringOptions[0]?.id ?? null;
    const needsOffering = scope === "offering" || scope === "course";
    const selected = offeringOptions.find((o) => o.id === effectiveOffering) ?? null;
    const params = {
        scope,
        period,
        limit: 25,
        ...(scope === "offering" && effectiveOffering ? { offering: effectiveOffering } : {}),
        ...(scope === "course" && selected ? { course: selected.course_id } : {}),
    };
    const ready = !needsOffering || selected !== null;
    const { data, isLoading, isError, refetch, isFetching } = useLeaderboard(params, ready);

    const rest = (data?.entries ?? []).filter((e) => e.rank === null || e.rank > 3);
    const meOutside = data?.me && !data.entries.some((e) => e.is_me) ? data.me : null;

    const togglePrivacy = async (showName: boolean) => {
        try {
            await setPref.mutateAsync(showName);
            toast.success(showName ? t("privacy_on") : t("privacy_off"));
        } catch (e) {
            toast.error(errorMessage(e, t("privacy_error")));
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader title={t("title")} description={t("subtitle")} />

            <div className="flex flex-wrap items-center gap-3">
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={scope}
                    onValueChange={(v) => v && setScope(v as LeaderboardScope)}
                    aria-label={t("scope")}
                >
                    <ToggleGroupItem value="institution">{t("scope_institution")}</ToggleGroupItem>
                    <ToggleGroupItem value="course">{t("scope_course")}</ToggleGroupItem>
                    <ToggleGroupItem value="offering">{t("scope_offering")}</ToggleGroupItem>
                </ToggleGroup>
                {needsOffering ? (
                    <select
                        aria-label={t("pick_offering")}
                        value={effectiveOffering ?? ""}
                        onChange={(e) => setOfferingId(Number(e.target.value))}
                        className="h-9 max-w-64 rounded-md border bg-background px-3 text-sm"
                    >
                        {offeringOptions.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.course_title}
                                {o.section_code ? ` · ${o.section_code}` : ""}
                            </option>
                        ))}
                    </select>
                ) : null}
                <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={period}
                    onValueChange={(v) => v && setPeriod(v as LeaderboardPeriod)}
                    aria-label={t("period")}
                >
                    <ToggleGroupItem value="all">{t("period_all")}</ToggleGroupItem>
                    <ToggleGroupItem value="term">{t("period_term")}</ToggleGroupItem>
                    <ToggleGroupItem value="month">{t("period_month")}</ToggleGroupItem>
                </ToggleGroup>
                {isLearner ? (
                    <label className="ms-auto flex items-center gap-2 text-sm">
                        <Switch
                            checked={pref.data?.show_name ?? true}
                            disabled={pref.isLoading || setPref.isPending}
                            onCheckedChange={togglePrivacy}
                        />
                        {t("show_my_name")}
                    </label>
                ) : null}
            </div>

            {!ready ? (
                <StateView icon={Trophy} title={t("no_course_title")} description={t("no_course_body")} />
            ) : isLoading ? (
                <div className="space-y-3" aria-busy="true">
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-44 rounded-xl" />
                        ))}
                    </div>
                    <Skeleton className="h-64 rounded-xl" />
                </div>
            ) : isError || !data ? (
                <StateView
                    tone="danger"
                    icon={AlertCircle}
                    title={t("error_title")}
                    description={t("error_body")}
                    actions={
                        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                            <RefreshCw className="size-4" aria-hidden /> {t("retry")}
                        </Button>
                    }
                />
            ) : data.entries.length === 0 ? (
                <StateView icon={Trophy} title={t("empty_title")} description={t("empty_body")} />
            ) : (
                <div className="space-y-5">
                    <p className="text-sm text-muted-foreground">
                        {data.label ? `${data.label} · ` : ""}
                        {t("participants", { count: data.participants })}
                    </p>
                    <Podium entries={data.entries} scoring={data.scoring} />
                    {rest.length > 0 ? (
                        <ol className="divide-y rounded-xl border bg-card" aria-label={t("ranking")}>
                            {rest.map((e, i) => (
                                <li
                                    key={`${e.rank}-${i}`}
                                    className={cn("flex items-center gap-3 px-4 py-2.5", e.is_me && "bg-accent")}
                                >
                                    <span className="w-8 text-sm font-medium tabular-nums text-muted-foreground">
                                        {fmt.num(e.rank, 0)}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <Person entry={e} />
                                    </div>
                                    <span className="text-sm font-semibold tabular-nums">{fmt.num(e.score, 1)}</span>
                                    <BreakdownPopover entry={e} scoring={data.scoring} />
                                </li>
                            ))}
                        </ol>
                    ) : null}
                    {meOutside ? (
                        <div className="flex items-center gap-3 rounded-xl border-2 border-primary bg-accent px-4 py-2.5">
                            <span className="w-8 text-sm font-semibold tabular-nums">{fmt.num(meOutside.rank, 0)}</span>
                            <div className="min-w-0 flex-1">
                                <Person entry={meOutside} />
                            </div>
                            <span className="text-sm font-semibold tabular-nums">{fmt.num(meOutside.score, 1)}</span>
                            <BreakdownPopover entry={meOutside} scoring={data.scoring} />
                        </div>
                    ) : null}
                </div>
            )}
        </div>
    );
}
