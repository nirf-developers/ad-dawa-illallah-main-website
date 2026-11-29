"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  Eye,
  EyeOff,
  FileQuestion,
  ImageIcon,
  Megaphone,
  MoreHorizontal,
  Newspaper,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { useContentList, useContentMutations, type ActivityItem, type NewsItem } from "@/lib/queries/org";
import {
  CardGridSkeleton,
  FilterSelect,
  PageShell,
  PaginationBar,
  SearchInput,
  StatusBadge,
  Toolbar,
  apiErrorMessage,
  paginate,
  useDateFormat,
} from "@/components/org-admin/shared/kit";
import { PostFormDialog, NEWS_CATEGORIES, categoryKey } from "./post-form-dialog";

type PostResource = "news" | "activities";
type Post = NewsItem | ActivityItem;
const PAGE_SIZE = 12;

/** News and activities share one manager: a filterable card grid with a publish workflow. */
export function PostsManager({ resource }: { resource: PostResource }) {
  const t = useTranslations("orgAdmin.posts");
  const tr = useTranslations(`orgAdmin.posts.${resource}`);
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const dates = useDateFormat();

  const { data, isLoading, isError, refetch, isFetching } = useContentList(resource);
  const { patch, remove } = useContentMutations(resource);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Post | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const posts = useMemo(() => (data ?? []) as Post[], [data]);
  const hasCategory = resource === "news";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = posts.filter((p) => {
      if (q && !`${p.title} ${p.content ?? ""}`.toLowerCase().includes(q)) return false;
      if (status === "published" && !p.is_published) return false;
      if (status === "draft" && p.is_published) return false;
      if (hasCategory && category !== "all" && (p as NewsItem).category !== category) return false;
      return true;
    });
    return rows.sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      return sort === "oldest" ? diff : -diff;
    });
  }, [posts, search, status, category, sort, hasCategory]);

  const counts = useMemo(
    () => ({ total: posts.length, published: posts.filter((p) => p.is_published).length }),
    [posts]
  );
  const filtersActive = search !== "" || status !== "all" || category !== "all";
  const pageRows = paginate(filtered, page, PAGE_SIZE);

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setCategory("all");
    setPage(1);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const togglePublish = (post: Post) =>
    patch.mutate(
      { id: post.id, payload: { is_published: !post.is_published } },
      {
        onSuccess: () => toast.success(post.is_published ? t("toast_unpublished") : t("toast_published")),
        onError: (e) => toast.error(apiErrorMessage(e, t("toast_status_failed"))),
      }
    );

  const handleDelete = async (post: Post) => {
    const ok = await confirm({
      title: tr("delete_title"),
      description: t("delete_body", { title: post.title }),
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(post.id, {
      onSuccess: () => toast.success(t("toast_deleted")),
      onError: (e) => toast.error(apiErrorMessage(e, t("toast_delete_failed"))),
    });
  };

  const Icon = resource === "news" ? Newspaper : Megaphone;

  return (
    <PageShell>
      <PageHeader
        title={tr("title")}
        description={tr("description")}
        actions={
          <Button onClick={openCreate}>
            <Plus aria-hidden />
            {tr("create")}
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Toolbar>
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder={t("search_placeholder")}
          />
          <FilterSelect
            label={t("filter_status")}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { value: "all", label: t("status_all") },
              { value: "published", label: t("status_published") },
              { value: "draft", label: t("status_draft") },
            ]}
          />
          {hasCategory ? (
            <FilterSelect
              label={t("filter_category")}
              value={category}
              onChange={(v) => {
                setCategory(v);
                setPage(1);
              }}
              options={[
                { value: "all", label: t("category_all") },
                ...NEWS_CATEGORIES.map((c) => ({ value: c, label: t(`categories.${categoryKey(c)}`) })),
              ]}
            />
          ) : null}
          <FilterSelect
            label={t("sort_label")}
            value={sort}
            onChange={setSort}
            className="sm:w-36"
            options={[
              { value: "newest", label: t("sort_newest") },
              { value: "oldest", label: t("sort_oldest") },
            ]}
          />
        </Toolbar>
        {!isLoading && !isError ? (
          <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
            {t("counts", { total: counts.total, published: counts.published, drafts: counts.total - counts.published })}
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <CardGridSkeleton />
      ) : isError ? (
        <StateView
          icon={AlertTriangle}
          tone="danger"
          title={tCommon("load_error_title")}
          description={tCommon("load_error_body")}
          actions={
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              {tCommon("retry")}
            </Button>
          }
        />
      ) : posts.length === 0 ? (
        <StateView
          icon={Icon}
          title={tr("empty_title")}
          description={tr("empty_body")}
          actions={
            <Button onClick={openCreate}>
              <Plus aria-hidden />
              {tr("create")}
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <StateView
          icon={FileQuestion}
          title={tCommon("no_matches_title")}
          description={tCommon("no_matches_body")}
          actions={
            filtersActive ? (
              <Button variant="outline" onClick={resetFilters}>
                {tCommon("clear_filters")}
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pageRows.map((post) => (
              <li key={post.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
                <div className="relative aspect-[16/9] bg-muted">
                  {post.cover_pic ? (
                    // eslint-disable-next-line @next/next/no-img-element -- arbitrary remote hosts
                    <img src={post.cover_pic} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="size-8" aria-hidden />
                      <span className="sr-only">{t("no_cover")}</span>
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <StatusBadge tone={post.is_published ? "success" : "neutral"} className="shadow-sm">
                      {post.is_published ? t("status_published") : t("status_draft")}
                    </StatusBadge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CalendarDays className="size-3.5" aria-hidden />
                      {dates.date(post.date)}
                    </span>
                    {hasCategory ? (
                      <>
                        <span aria-hidden>·</span>
                        <span>{categoryLabel(t, (post as NewsItem).category)}</span>
                      </>
                    ) : null}
                  </div>
                  <h2 className="line-clamp-2 font-semibold leading-snug text-foreground">{post.title}</h2>
                  <p className="line-clamp-3 text-sm text-muted-foreground">{post.content || t("no_content")}</p>
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <Button
                      variant={post.is_published ? "outline" : "default"}
                      size="sm"
                      onClick={() => togglePublish(post)}
                      disabled={patch.isPending && patch.variables?.id === post.id}
                    >
                      {post.is_published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                      {post.is_published ? t("unpublish") : t("publish")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditing(post);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil aria-hidden />
                      {tCommon("edit")}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={tCommon("more_actions_for", { name: post.title })}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditing(post);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil aria-hidden />
                          {tCommon("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => void handleDelete(post)}>
                          <Trash2 aria-hidden />
                          {tCommon("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="rounded-xl border bg-card">
            <PaginationBar page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      <PostFormDialog resource={resource} open={formOpen} onOpenChange={setFormOpen} post={editing} />
    </PageShell>
  );
}

function categoryLabel(t: ReturnType<typeof useTranslations>, value: string) {
  const key = categoryKey(value);
  return t.has(`categories.${key}`) ? t(`categories.${key}`) : value;
}
