"use client";

import { useTranslations } from "next-intl";
import { Megaphone, Pin } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useAnnouncements } from "@/lib/queries/engagement";
import { Button } from "@/components/ui/button";
import { useRelativeTime } from "./shared";

/** Compact list of the latest announcements for dashboards. */
export function AnnouncementsWidget({ limit = 5 }: { limit?: number }) {
  const t = useTranslations("engagement");
  const relative = useRelativeTime();
  const { data, isPending, isError, refetch } = useAnnouncements({ page: 1, page_size: limit });
  const items = (data?.results ?? []).filter((a) => a.is_published).slice(0, limit);

  return (
    <section className="rounded-xl border bg-card" aria-labelledby="ann-widget-title">
      <header className="flex items-center justify-between gap-2 px-4 pt-4">
        <h2 id="ann-widget-title" className="flex items-center gap-2 text-sm font-semibold">
          <Megaphone className="size-4 text-muted-foreground" aria-hidden />
          {t("widget.title")}
        </h2>
        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" asChild>
          <Link href="/announcements">{t("widget.view_all")}</Link>
        </Button>
      </header>

      <div className="p-2 pt-1">
        {isPending ? (
          <div className="space-y-2 p-2" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-md bg-muted" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            <p>{t("common.load_error")}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("widget.empty")}</p>
        ) : (
          <ul>
            {items.map((a) => (
              <li key={a.id}>
                <Link
                  href="/announcements"
                  className="block rounded-lg px-3 py-2 transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                >
                  <span className="flex items-center gap-1.5">
                    {a.pinned && <Pin className="size-3 shrink-0 text-primary" aria-label={t("announcements.pinned")} />}
                    <span className={cn("truncate text-sm", a.is_seen ? "font-medium" : "font-semibold")}>{a.title}</span>
                    {!a.is_seen && (
                      <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-info" />
                        <span className="sr-only">{t("announcements.new_badge")}</span>
                      </>
                    )}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {a.offering_label ?? t("announcements.institution_wide")} · {relative(a.publish_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
