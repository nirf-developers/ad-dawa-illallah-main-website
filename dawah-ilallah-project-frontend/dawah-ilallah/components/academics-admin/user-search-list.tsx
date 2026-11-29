"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Search } from "lucide-react";

import type { User } from "@/lib/api/users";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useUserSearch } from "@/lib/queries/academics";
import { cn, safeImageSrc } from "@/lib/utils";
import { initials, useDebounced } from "./utils";

export function UserAvatar({ name, photo, className }: { name?: string | null; photo?: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-8", className)}>
      <AvatarImage src={safeImageSrc(photo)} alt="" />
      <AvatarFallback className="bg-accent text-[11px] font-semibold text-accent-foreground">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}

/**
 * Server-side user search with either checkboxes (multi) or an add button
 * per row (single). `excludeIds` hides people already chosen elsewhere.
 */
export function UserSearchList({
  excludeIds,
  selected,
  onToggle,
  onPick,
  label,
  className,
}: {
  excludeIds?: Set<number>;
  selected?: Map<number, User>;
  onToggle?: (user: User) => void;
  onPick?: (user: User) => void;
  label: string;
  className?: string;
}) {
  const t = useTranslations("academicsAdmin.common");
  const [q, setQ] = useState("");
  const debounced = useDebounced(q.trim(), 300);
  const { data = [], isFetching, isError } = useUserSearch(debounced);
  const rows = data.filter((u) => !excludeIds?.has(u.id));

  return (
    <div className={cn("space-y-2", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          aria-label={label}
          placeholder={t("search_people")}
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {isFetching ? (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
        ) : null}
      </div>
      <ul className="max-h-64 divide-y overflow-y-auto rounded-md border" aria-label={label} aria-busy={isFetching}>
        {isError ? (
          <li className="px-3 py-6 text-center text-sm text-destructive">{t("people_load_error")}</li>
        ) : rows.length === 0 && !isFetching ? (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">
            {debounced ? t("no_people_match") : t("type_to_search_people")}
          </li>
        ) : (
          rows.map((u) => {
            const checked = selected?.has(u.id) ?? false;
            const body = (
              <>
                <UserAvatar name={u.full_name || u.username} photo={u.profile_photo} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{u.full_name || u.username}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {u.username}
                    {u.email ? ` · ${u.email}` : ""}
                  </span>
                </span>
              </>
            );
            if (onToggle) {
              return (
                <li key={u.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent/50">
                    <Checkbox checked={checked} onCheckedChange={() => onToggle(u)} aria-label={u.full_name || u.username} />
                    {body}
                  </label>
                </li>
              );
            }
            return (
              <li key={u.id} className="flex items-center gap-3 px-3 py-2">
                {body}
                <Button type="button" size="xs" variant="secondary" onClick={() => onPick?.(u)}>
                  <Plus aria-hidden /> {t("add")}
                </Button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
