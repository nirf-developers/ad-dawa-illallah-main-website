"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Calendar, Search } from "lucide-react";

import type { AcademicTerm } from "@/lib/api/academic-terms";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function TermSelectorPanel({
    terms,
    selectedId,
    onSelect,
    isLoading,
    slotCounts,
}: {
    terms: AcademicTerm[];
    selectedId: number | null;
    onSelect: (id: number) => void;
    isLoading: boolean;
    slotCounts: Record<number, number>;
}) {
    const t = useTranslations("academicsAdmin.routinePlanner");
    const [search, setSearch] = useState("");

    const filtered = useMemo(() => {
        if (!search) return terms;
        const q = search.toLowerCase();
        return terms.filter((term) => term.name.toLowerCase().includes(q));
    }, [terms, search]);

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b border-border/60 p-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                        type="search"
                        aria-label={t("search_terms")}
                        placeholder={t("search_terms")}
                        className="h-8 pl-9 text-sm"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto p-2" role="list">
                {isLoading ? (
                    Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)
                ) : filtered.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">{t("no_terms")}</p>
                ) : (
                    filtered.map((term) => {
                        const isSelected = term.id === selectedId;
                        const count = slotCounts[term.id] || 0;
                        return (
                            <button
                                key={term.id}
                                type="button"
                                role="listitem"
                                aria-current={isSelected || undefined}
                                onClick={() => onSelect(term.id)}
                                className={cn(
                                    "w-full rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    isSelected ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-accent/60"
                                )}
                            >
                                <div className="flex items-start gap-2.5">
                                    <div className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md", isSelected ? "bg-primary-foreground/20" : "bg-primary/10")}>
                                        <Calendar className={cn("h-3.5 w-3.5", isSelected ? "text-primary-foreground" : "text-primary")} aria-hidden />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold leading-tight">{term.name}</p>
                                        <p className={cn("mt-0.5 truncate text-[11px] tabular-nums", isSelected ? "text-primary-foreground/75" : "text-muted-foreground")}>
                                            {term.start_date} → {term.end_date}
                                        </p>
                                        <div className="mt-1 flex items-center gap-1.5">
                                            {term.is_current && (
                                                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-medium", isSelected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-success-soft text-success")}>
                                                    {t("current")}
                                                </span>
                                            )}
                                            <span className={cn("text-[10px] tabular-nums", isSelected ? "text-primary-foreground/70" : "text-muted-foreground")}>
                                                {t("weekly_slots", { count })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );
}
