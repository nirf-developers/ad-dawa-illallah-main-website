"use client";

import { useLocale, useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { formatBDT } from "./format";

type PriceSource = { is_free: boolean; price: string; sale_price: string | null; effective_price: string };

/** Free label, or price with the struck-through list price when on sale. */
export function PriceTag({ listing, className, size = "md" }: { listing: PriceSource; className?: string; size?: "md" | "lg" }) {
  const t = useTranslations("catalog.common");
  const locale = useLocale();
  const free = listing.is_free || Number(listing.effective_price) <= 0;
  const onSale = !free && listing.sale_price !== null && Number(listing.sale_price) < Number(listing.price);
  const main = size === "lg" ? "text-3xl" : "text-lg";

  if (free) return <span className={cn("font-semibold text-success", main, className)}>{t("free")}</span>;
  return (
    <span className={cn("inline-flex items-baseline gap-2 tabular-nums", className)}>
      <span className={cn("font-semibold text-foreground", main)}>{formatBDT(listing.effective_price, locale)}</span>
      {onSale ? (
        <span className="text-sm text-muted-foreground line-through">
          <span className="sr-only">{t("original_price")}</span>
          {formatBDT(listing.price, locale)}
        </span>
      ) : null}
    </span>
  );
}
