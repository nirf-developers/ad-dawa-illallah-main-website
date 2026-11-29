"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, SearchX, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StateView } from "@/components/app-shell/state-view";
import { cn } from "@/lib/utils";
import { useFacets, useListings } from "@/lib/queries/catalog";
import { levelKey } from "./format";
import { ListingCard, ListingCardSkeleton } from "./listing-card";

const PAGE_SIZE = 12;

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"
      )}
    >
      {children}
    </button>
  );
}

export function CatalogBrowser() {
  const t = useTranslations("catalog.browse");
  const tl = useTranslations("catalog.levels");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [price, setPrice] = useState<"" | "free" | "paid">("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const facets = useFacets();
  const listings = useListings({ search: debounced, category, level, price, page, page_size: PAGE_SIZE });

  const filtered = Boolean(debounced || category || level || price);
  const totalPages = listings.data?.total_pages ?? Math.max(1, Math.ceil((listings.data?.count ?? 0) / PAGE_SIZE));

  function reset() {
    setSearch("");
    setDebounced("");
    setCategory("");
    setLevel("");
    setPrice("");
    setPage(1);
  }
  function pick<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setPage(1);
  }

  return (
    <div>
      <div className="space-y-5">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t("search_placeholder")}
            aria-label={t("search_label")}
            className="h-11 rounded-full pl-11"
          />
        </div>

        <div className="space-y-3">
          {facets.data && facets.data.categories.length > 0 ? (
            <div role="group" aria-label={t("filter_category")} className="flex flex-wrap items-center gap-2">
              <Chip active={category === ""} onClick={() => pick(setCategory, "")}>{t("all_categories")}</Chip>
              {facets.data.categories.map((c) => (
                <Chip key={c} active={category === c} onClick={() => pick(setCategory, c)}>{c}</Chip>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div role="group" aria-label={t("filter_level")} className="flex flex-wrap items-center gap-2">
              <Chip active={level === ""} onClick={() => pick(setLevel, "")}>{t("all_levels")}</Chip>
              {(facets.data?.levels ?? []).map((l) => {
                const k = levelKey(l);
                return (
                  <Chip key={l} active={level === l} onClick={() => pick(setLevel, l)}>
                    {k ? tl(k) : l}
                  </Chip>
                );
              })}
            </div>
            <div role="group" aria-label={t("filter_price")} className="flex flex-wrap items-center gap-2">
              <Chip active={price === ""} onClick={() => pick(setPrice, "")}>{t("any_price")}</Chip>
              <Chip active={price === "free"} onClick={() => pick(setPrice, "free")}>{t("free_only")}</Chip>
              <Chip active={price === "paid"} onClick={() => pick(setPrice, "paid")}>{t("paid_only")}</Chip>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8" aria-live="polite">
        {listings.isError ? (
          <StateView
            icon={TriangleAlert}
            tone="danger"
            title={t("error_title")}
            description={t("error_body")}
            actions={<Button variant="outline" onClick={() => listings.refetch()}>{t("retry")}</Button>}
          />
        ) : listings.isPending ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <ListingCardSkeleton key={i} />)}
          </div>
        ) : listings.data.results.length === 0 ? (
          <StateView
            icon={SearchX}
            title={filtered ? t("no_match_title") : t("empty_title")}
            description={filtered ? t("no_match_body") : t("empty_body")}
            actions={filtered ? <Button variant="outline" onClick={reset}>{t("clear_filters")}</Button> : undefined}
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{t("result_count", { count: listings.data.count })}</p>
            <div className={cn("grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3", listings.isFetching && "opacity-70 transition-opacity")}>
              {listings.data.results.map((l) => <ListingCard key={l.id} listing={l} />)}
            </div>
            {totalPages > 1 ? (
              <nav aria-label={t("pagination")} className="mt-10 flex items-center justify-center gap-3">
                <Button variant="outline" size="sm" className="rounded-full" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="size-4" aria-hidden />
                  {t("previous")}
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground">{t("page_of", { page, total: totalPages })}</span>
                <Button variant="outline" size="sm" className="rounded-full" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {t("next")}
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </nav>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
