"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CheckCheck, Eye, Megaphone, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import type { Announcement } from "@/lib/api/engagement";
import {
  useAnnouncements, useAnnouncementTargets, useDeleteAnnouncement, useMarkAllAnnouncementsSeen,
  useMarkAnnouncementSeen,
} from "@/lib/queries/engagement";
import { useConfirm } from "@/components/providers/confirm-provider";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnnouncementComposer } from "./announcement-composer";
import { ListSkeleton, PersonAvatar, useActionError, useRelativeTime } from "./shared";

const PAGE_SIZE = 10;

export function AnnouncementsPage() {
  const t = useTranslations("engagement.announcements");
  const tc = useTranslations("engagement.common");
  const confirm = useConfirm();
  const onError = useActionError();

  const [scope, setScope] = useState<"all" | "institution">("all");
  const [page, setPage] = useState(1);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const list = useAnnouncements({
    scope: scope === "institution" ? "institution" : undefined,
    page,
    page_size: PAGE_SIZE,
  });
  const targets = useAnnouncementTargets();
  const remove = useDeleteAnnouncement();
  const markAll = useMarkAllAnnouncementsSeen();

  const canPost = targets.data?.can_post ?? false;
  const items = list.data?.results ?? [];
  const totalPages = list.data?.total_pages ?? 1;
  const hasUnseen = items.some((a) => a.is_published && !a.is_seen);

  function openComposer(a: Announcement | null) {
    setEditing(a);
    setComposerOpen(true);
  }

  async function onDelete(a: Announcement) {
    const ok = await confirm({
      title: t("delete_title"),
      description: t("delete_body"),
      confirmLabel: tc("delete"),
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(a.id, { onSuccess: () => toast.success(t("deleted")), onError });
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          canPost ? (
            <Button className="gap-1.5" onClick={() => openComposer(null)}>
              <Plus className="size-4" aria-hidden />
              {t("new")}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={scope}
          onValueChange={(v) => {
            setScope(v as "all" | "institution");
            setPage(1);
          }}
        >
          <SelectTrigger size="sm" className="w-48" aria-label={t("filter_label")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter_all")}</SelectItem>
            <SelectItem value="institution">{t("filter_institution")}</SelectItem>
          </SelectContent>
        </Select>
        {hasUnseen && (
          <Button
            variant="outline"
            size="sm"
            className="ms-auto gap-1.5"
            disabled={markAll.isPending}
            onClick={() => markAll.mutate(undefined, { onError })}
          >
            <CheckCheck className="size-4" aria-hidden />
            {t("mark_all_seen")}
          </Button>
        )}
      </div>

      {list.isPending ? (
        <ListSkeleton rows={3} />
      ) : list.isError ? (
        <StateView
          tone="danger"
          icon={Megaphone}
          title={tc("load_error")}
          actions={<Button onClick={() => list.refetch()}>{tc("retry")}</Button>}
        />
      ) : items.length === 0 ? (
        <StateView
          icon={Megaphone}
          title={t("empty_title")}
          description={canPost ? t("empty_staff_body") : t("empty_body")}
          actions={
            canPost ? (
              <Button className="gap-1.5" onClick={() => openComposer(null)}>
                <Plus className="size-4" aria-hidden />
                {t("new")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className={cn("space-y-4", list.isPlaceholderData && "opacity-60 transition-opacity")}>
          {items.map((a) => (
            <AnnouncementCard key={a.id} a={a} onEdit={() => openComposer(a)} onDelete={() => onDelete(a)} />
          ))}

          {totalPages > 1 && (
            <nav className="flex items-center justify-between gap-2" aria-label={t("title")}>
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                ←
              </Button>
              <span className="text-sm text-muted-foreground tabular-nums">
                {page} / {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                →
              </Button>
            </nav>
          )}
        </div>
      )}

      {canPost && targets.data && (
        <AnnouncementComposer
          open={composerOpen}
          onOpenChange={setComposerOpen}
          targets={targets.data}
          editing={editing}
        />
      )}
    </div>
  );
}

function AnnouncementCard({
  a,
  onEdit,
  onDelete,
}: {
  a: Announcement;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("engagement.announcements");
  const tc = useTranslations("engagement.common");
  const format = useFormatter();
  const relative = useRelativeTime();
  const markSeen = useMarkAnnouncementSeen();
  const onError = useActionError();
  const isNew = a.is_published && !a.is_seen;

  return (
    <article
      className={cn(
        "rounded-xl border bg-card p-4 sm:p-5",
        a.pinned && "border-primary/40",
        isNew && "ring-1 ring-info/30"
      )}
    >
      <header className="flex items-start gap-3">
        <PersonAvatar user={a.author} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-base font-semibold leading-snug">{a.title}</h2>
            {a.pinned && (
              <Badge variant="secondary" className="gap-1">
                <Pin aria-hidden /> {t("pinned")}
              </Badge>
            )}
            {!a.is_published && <Badge className="border-transparent bg-warning-soft text-warning">{t("scheduled")}</Badge>}
            {isNew && <Badge className="border-transparent bg-info-soft text-info">{t("new_badge")}</Badge>}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {a.author ? `${t("posted_by", { name: a.author.full_name })} · ` : ""}
            {a.is_published
              ? relative(a.publish_at)
              : t("scheduled_for", { when: format.dateTime(new Date(a.publish_at), { dateStyle: "medium", timeStyle: "short" }) })}
            {" · "}
            {a.offering_label ?? t("institution_wide")}
          </p>
        </div>
        {a.can_edit && (
          <div className="flex shrink-0 items-center">
            <Button variant="ghost" size="icon" className="size-8" aria-label={t("edit")} onClick={onEdit}>
              <Pencil className="size-4" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground hover:text-destructive"
              aria-label={tc("delete")}
              onClick={onDelete}
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        )}
      </header>

      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{a.body}</p>

      {(a.seen_count !== null || isNew) && (
        <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
          {a.seen_count !== null ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Eye className="size-3.5" aria-hidden />
              {t("seen_count", { count: a.seen_count })}
            </span>
          ) : (
            <span />
          )}
          {isNew && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={markSeen.isPending}
              onClick={() => markSeen.mutate(a.id, { onError })}
            >
              {t("mark_seen")}
            </Button>
          )}
        </footer>
      )}
    </article>
  );
}
