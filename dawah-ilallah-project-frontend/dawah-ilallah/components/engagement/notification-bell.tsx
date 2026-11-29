"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellOff, CheckCheck } from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/lib/api/engagement";
import {
  useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useUnreadCount,
} from "@/lib/queries/engagement";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { kindIcon, ListSkeleton, useActionError, useRelativeTime } from "./shared";

const LIST_FILTERS = { page: 1, page_size: 8 };

export function NotificationBell() {
  const t = useTranslations("engagement");
  const router = useRouter();
  const relative = useRelativeTime();
  const onError = useActionError();
  const [open, setOpen] = useState(false);

  const unread = useUnreadCount();
  const list = useNotifications(LIST_FILTERS, open);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const count = unread.data ?? 0;
  const label = count > 0 ? t("bell.label_unread", { count }) : t("bell.label");

  function openItem(n: AppNotification) {
    setOpen(false);
    if (!n.is_read) markRead.mutate(n.id, { onError });
    if (n.link) router.push(n.link);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-8" aria-label={label}>
          <Bell className="size-4" aria-hidden />
          {count > 0 && (
            <span
              aria-hidden
              className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white tabular-nums"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] gap-0 p-0">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2.5">
          <h2 className="text-sm font-semibold">{t("bell.title")}</h2>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-xs"
            disabled={count === 0 || markAll.isPending}
            onClick={() => markAll.mutate(undefined, { onError })}
          >
            <CheckCheck className="size-3.5" aria-hidden />
            {t("bell.mark_all")}
          </Button>
        </div>

        <div className="max-h-[22rem] overflow-y-auto">
          {list.isPending ? (
            <div className="p-3">
              <ListSkeleton rows={3} />
            </div>
          ) : list.isError ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              <p>{t("common.load_error")}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => list.refetch()}>
                {t("common.retry")}
              </Button>
            </div>
          ) : list.data.results.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <BellOff className="size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium">{t("bell.empty_title")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("bell.empty_body")}</p>
            </div>
          ) : (
            <ul className="divide-y">
              {list.data.results.map((n) => {
                const Icon = kindIcon(n.kind);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={cn(
                        "flex w-full items-start gap-3 px-3 py-2.5 text-start transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none",
                        !n.is_read && "bg-info-soft/50"
                      )}
                    >
                      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-sm", !n.is_read ? "font-semibold" : "font-medium")}>
                          {n.title}
                        </span>
                        {n.body && <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>}
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">{relative(n.created_at)}</span>
                      </span>
                      {!n.is_read && (
                        <>
                          <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-info" />
                          <span className="sr-only">{t("notifications.unread_dot")}</span>
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t p-1.5">
          <Button variant="ghost" size="sm" className="w-full" asChild>
            <Link href="/notifications" onClick={() => setOpen(false)}>
              {t("bell.view_all")}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
