"use client";

import { BarChart3, BookOpen, Calendar, Clock, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { Listing } from "@/lib/api/catalog";
import { formatDate, levelKey } from "./format";
import { PriceTag } from "./price-tag";

export function ListingCard({ listing }: { listing: Listing }) {
  const t = useTranslations("catalog.browse");
  const tl = useTranslations("catalog.levels");
  const locale = useLocale();
  const lk = levelKey(listing.level);
  const closed = !listing.enrollment_open || listing.seats_left === 0;

  return (
    <Link
      href={`/course/${listing.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative h-44 overflow-hidden bg-muted md:h-48">
        {listing.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={listing.thumbnail}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <BookOpen className="size-12 text-muted-foreground/30" aria-hidden />
          </div>
        )}
        {listing.category ? (
          <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            {listing.category}
          </span>
        ) : null}
        {listing.featured ? (
          <span className="absolute right-3 top-3 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
            {t("featured")}
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
          {lk && lk !== "all" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-medium text-tertiary dark:text-primary">
              <BarChart3 className="size-3" aria-hidden />
              {tl(lk)}
            </span>
          ) : null}
          {listing.duration ? (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Clock className="size-3" aria-hidden />
              {listing.duration}
            </span>
          ) : null}
        </div>

        <h3 className="mb-2 line-clamp-2 font-display text-lg text-foreground transition-colors duration-200 group-hover:text-tertiary dark:group-hover:text-primary md:text-xl">
          {listing.title}
        </h3>
        {listing.headline || listing.description ? (
          <p className="line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
            {listing.headline || listing.description}
          </p>
        ) : (
          <div className="flex-1" />
        )}

        <div className="mt-5 flex items-end justify-between gap-3 border-t border-border pt-4">
          <PriceTag listing={listing} />
          <div className="flex flex-col items-end gap-1 text-xs text-muted-foreground">
            {listing.next_start_date ? (
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3" aria-hidden />
                {t("starts", { date: formatDate(listing.next_start_date, locale) })}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <Users className="size-3" aria-hidden />
              {closed
                ? t("enrollment_closed")
                : listing.seats_left === null
                  ? t("seats_open")
                  : t("seats_left", { count: listing.seats_left })}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card" aria-hidden>
      <div className="h-44 animate-pulse bg-muted md:h-48" />
      <div className="space-y-3 p-5">
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-6 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
