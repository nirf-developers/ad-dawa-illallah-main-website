"use client";

import { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { BellOff, CheckCheck, Mail, MailOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { EMAIL_GROUPS, type AppNotification, type EmailGroup } from "@/lib/api/engagement";
import {
  useDeleteNotification, useMarkAllNotificationsRead, useMarkNotificationRead, useMarkNotificationUnread,
  useNotifications, usePreferences, useUpdatePreferences,
} from "@/lib/queries/engagement";
import { useConfirm } from "@/components/providers/confirm-provider";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { KNOWN_KINDS, kindIcon, ListSkeleton, useActionError, useRelativeTime } from "./shared";

const PAGE_SIZE = 20;
const ALL = "__all__";

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function NotificationsPage() {
  const t = useTranslations("engagement");
  const format = useFormatter();
  const confirm = useConfirm();
  const router = useRouter();
  const relative = useRelativeTime();
  const onError = useActionError();

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [kind, setKind] = useState<string>(ALL);
  const [page, setPage] = useState(1);

  const filters = { unread: unreadOnly, kind: kind === ALL ? undefined : kind, page, page_size: PAGE_SIZE };
  const list = useNotifications(filters);
  const markRead = useMarkNotificationRead();
  const markUnread = useMarkNotificationUnread();
  const markAll = useMarkAllNotificationsRead();
  const remove = useDeleteNotification();

  const groups = useMemo(() => {
    const out: { key: string; label: string; items: AppNotification[] }[] = [];
    const now = new Date();
    const todayKey = dayKey(now.toISOString());
    const yesterdayKey = dayKey(new Date(now.getTime() - 86_400_000).toISOString());
    for (const n of list.data?.results ?? []) {
      const key = dayKey(n.created_at);
      let g = out.find((x) => x.key === key);
      if (!g) {
        const label =
          key === todayKey
            ? t("notifications.today")
            : key === yesterdayKey
              ? t("notifications.yesterday")
              : format.dateTime(new Date(n.created_at), { dateStyle: "full" });
        g = { key, label, items: [] };
        out.push(g);
      }
      g.items.push(n);
    }
    return out;
  }, [list.data, format, t]);

  function open(n: AppNotification) {
    if (!n.is_read) markRead.mutate(n.id, { onError });
    if (n.link) router.push(n.link);
  }

  async function onDelete(n: AppNotification) {
    const ok = await confirm({
      title: t("notifications.delete_title"),
      description: t("notifications.delete_body"),
      confirmLabel: t("common.delete"),
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(n.id, { onSuccess: () => toast.success(t("notifications.deleted")), onError });
  }

  const totalPages = list.data?.total_pages ?? 1;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader title={t("notifications.title")} description={t("notifications.description")} />

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">{t("notifications.title")}</TabsTrigger>
          <TabsTrigger value="prefs">{t("notifications.prefs_title")}</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label={t("notifications.title")} className="inline-flex rounded-lg border p-0.5">
              {[
                { v: false, label: t("notifications.tab_all") },
                { v: true, label: t("notifications.tab_unread") },
              ].map((o) => (
                <Button
                  key={String(o.v)}
                  size="sm"
                  variant={unreadOnly === o.v ? "secondary" : "ghost"}
                  aria-pressed={unreadOnly === o.v}
                  className="h-7"
                  onClick={() => {
                    setUnreadOnly(o.v);
                    setPage(1);
                  }}
                >
                  {o.label}
                </Button>
              ))}
            </div>

            <Select
              value={kind}
              onValueChange={(v) => {
                setKind(v);
                setPage(1);
              }}
            >
              <SelectTrigger size="sm" className="w-44" aria-label={t("notifications.kind_filter")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("notifications.all_kinds")}</SelectItem>
                {KNOWN_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`kinds.${k}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              className="ms-auto gap-1.5"
              disabled={markAll.isPending}
              onClick={() =>
                markAll.mutate(undefined, { onSuccess: () => toast.success(t("notifications.all_marked")), onError })
              }
            >
              <CheckCheck className="size-4" aria-hidden />
              {t("notifications.mark_all")}
            </Button>
          </div>

          {list.isPending ? (
            <ListSkeleton rows={5} />
          ) : list.isError ? (
            <StateView
              tone="danger"
              icon={BellOff}
              title={t("common.load_error")}
              actions={<Button onClick={() => list.refetch()}>{t("common.retry")}</Button>}
            />
          ) : groups.length === 0 ? (
            <StateView
              icon={BellOff}
              title={unreadOnly ? t("notifications.empty_unread_title") : t("notifications.empty_title")}
              description={unreadOnly ? t("notifications.empty_unread_body") : t("notifications.empty_body")}
            />
          ) : (
            <div className={cn("space-y-6", list.isPlaceholderData && "opacity-60 transition-opacity")}>
              {groups.map((g) => (
                <section key={g.key} aria-label={g.label}>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {g.label}
                  </h2>
                  <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                    {g.items.map((n) => {
                      const Icon = kindIcon(n.kind);
                      return (
                        <li key={n.id} className={cn("flex items-start gap-3 p-3", !n.is_read && "bg-info-soft/40")}>
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                            <Icon className="size-4" aria-hidden />
                          </span>
                          <button
                            type="button"
                            onClick={() => open(n)}
                            className="min-w-0 flex-1 rounded-sm text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            <span className="flex items-center gap-2">
                              <span className={cn("truncate text-sm", n.is_read ? "font-medium" : "font-semibold")}>
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <>
                                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-info" />
                                  <span className="sr-only">{t("notifications.unread_dot")}</span>
                                </>
                              )}
                            </span>
                            {n.body && (
                              <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{n.body}</span>
                            )}
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {t(`kinds.${KNOWN_KINDS.includes(n.kind) ? n.kind : "system"}`)} · {relative(n.created_at)}
                            </span>
                          </button>
                          <div className="flex shrink-0 items-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={n.is_read ? t("notifications.mark_unread") : t("notifications.mark_read")}
                              title={n.is_read ? t("notifications.mark_unread") : t("notifications.mark_read")}
                              onClick={() =>
                                n.is_read
                                  ? markUnread.mutate(n.id, { onError })
                                  : markRead.mutate(n.id, { onError })
                              }
                            >
                              {n.is_read ? <Mail className="size-4" aria-hidden /> : <MailOpen className="size-4" aria-hidden />}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 text-muted-foreground hover:text-destructive"
                              aria-label={t("notifications.delete")}
                              title={t("notifications.delete")}
                              onClick={() => onDelete(n)}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

              {totalPages > 1 && (
                <nav className="flex items-center justify-between gap-2" aria-label={t("notifications.title")}>
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    {t("notifications.previous")}
                  </Button>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {t("notifications.page", { page, total: totalPages })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t("notifications.next")}
                  </Button>
                </nav>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="prefs" className="mt-4">
          <EmailPreferences />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmailPreferences() {
  const t = useTranslations("engagement");
  const prefs = usePreferences();
  const update = useUpdatePreferences();
  const onError = useActionError();

  if (prefs.isPending) return <ListSkeleton rows={4} />;
  if (prefs.isError) {
    return (
      <StateView
        tone="danger"
        icon={Mail}
        title={t("notifications.prefs_error")}
        actions={<Button onClick={() => prefs.refetch()}>{t("common.retry")}</Button>}
      />
    );
  }

  const data = prefs.data;
  const save = (patch: Parameters<typeof update.mutate>[0]) =>
    update.mutate(patch, { onSuccess: () => toast.success(t("notifications.prefs_saved")), onError });

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{t("notifications.prefs_description")}</p>

      <div className="flex items-center justify-between gap-4 border-b pb-4">
        <div>
          <Label htmlFor="pref-master" className="text-sm font-medium">
            {t("notifications.prefs_master")}
          </Label>
          <p className="text-xs text-muted-foreground">{t("notifications.prefs_master_hint")}</p>
        </div>
        <Switch
          id="pref-master"
          checked={data.email_enabled}
          disabled={update.isPending}
          onCheckedChange={(v) => save({ email_enabled: v })}
        />
      </div>

      <ul className="space-y-3">
        {EMAIL_GROUPS.map((g: EmailGroup) => (
          <li key={g} className="flex items-center justify-between gap-4">
            <Label htmlFor={`pref-${g}`} className={cn("text-sm", !data.email_enabled && "text-muted-foreground")}>
              {t(`groups.${g}`)}
            </Label>
            <Switch
              id={`pref-${g}`}
              checked={data.email_groups?.[g] ?? true}
              disabled={!data.email_enabled || update.isPending}
              onCheckedChange={(v) => save({ email_groups: { [g]: v } })}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
