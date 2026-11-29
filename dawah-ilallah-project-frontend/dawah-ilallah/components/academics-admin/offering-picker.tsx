"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronsUpDown } from "lucide-react";

import type { CourseOffering } from "@/lib/api/course-offerings";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOfferingOptions } from "@/lib/queries/academics";
import { useAuthStore } from "@/store/auth-store";
import { filterInstructorOfferings } from "@/lib/course-offering-access";
import { cn } from "@/lib/utils";
import { OfferingStatusBadge } from "./status-badge";

export function offeringLabel(o: Pick<CourseOffering, "course_name" | "section_code"> | undefined) {
  if (!o) return "";
  return `${o.course_name ?? ""} · ${o.section_code}`;
}

/** Offerings the current user may manage (instructors see only their own). */
export function useManageableOfferings() {
  const user = useAuthStore((s) => s.user);
  const query = useOfferingOptions();
  const offerings = useMemo(() => filterInstructorOfferings(query.data ?? [], user), [query.data, user]);
  return { ...query, offerings };
}

/**
 * Searchable offering selector (course · section · term). Running offerings
 * are listed first because that is what staff work on day to day.
 */
export function OfferingPicker({
  offerings,
  value,
  onChange,
  loading,
  className,
}: {
  offerings: CourseOffering[];
  value: number | null;
  onChange: (id: number) => void;
  loading?: boolean;
  className?: string;
}) {
  const t = useTranslations("academicsAdmin.common");
  const [open, setOpen] = useState(false);
  const selected = offerings.find((o) => o.id === value);

  const sorted = useMemo(() => {
    const rank = (s: string) => (s === "running" ? 0 : s === "draft" ? 1 : 2);
    return [...offerings].sort((a, b) => rank(a.status) - rank(b.status));
  }, [offerings]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          role="combobox"
          aria-expanded={open}
          aria-label={t("choose_offering")}
          className={cn(
            "h-10 w-full justify-between border bg-background px-3 text-sm font-normal sm:w-96",
            className
          )}
          disabled={loading}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {loading ? t("loading") : selected ? offeringLabel(selected) : t("choose_offering")}
          </span>
          <ChevronsUpDown className="opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-72 p-0" align="start">
        <Command
          filter={(itemValue, search) => (itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}
        >
          <CommandInput placeholder={t("search_offerings")} />
          <CommandList>
            <CommandEmpty>{t("no_offerings_match")}</CommandEmpty>
            <CommandGroup>
              {sorted.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.course_name} ${o.section_code} ${o.academic_term_name} #${o.id}`}
                  onSelect={() => {
                    onChange(o.id);
                    setOpen(false);
                  }}
                  className="flex items-start gap-2"
                >
                  <Check className={cn("mt-0.5", o.id === value ? "opacity-100" : "opacity-0")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{offeringLabel(o)}</span>
                    <span className="block truncate text-xs text-muted-foreground">{o.academic_term_name}</span>
                  </span>
                  <OfferingStatusBadge status={o.status} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
