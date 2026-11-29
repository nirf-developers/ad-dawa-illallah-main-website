"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useContentMutations, type ActivityItem, type NewsItem } from "@/lib/queries/org";
import { Field, apiErrorMessage, apiFieldErrors } from "@/components/org-admin/shared/kit";
import { ImageField } from "@/components/org-admin/shared/image-field";

/** Stored category values (the backend keeps the English label as the value). */
export const NEWS_CATEGORIES = ["Community Events", "Education", "Charity", "Youth Programs", "Announcements"];
export const categoryKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "_");

type Resource = "news" | "activities";
type Post = NewsItem | ActivityItem;

const today = () => new Date().toISOString().slice(0, 10);

export function PostFormDialog({
  resource,
  open,
  onOpenChange,
  post,
}: {
  resource: Resource;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: Post | null;
}) {
  const t = useTranslations("orgAdmin.posts");
  const tr = useTranslations(`orgAdmin.posts.${resource}`);
  const tCommon = useTranslations("orgAdmin.common");
  const { save } = useContentMutations(resource);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [cover, setCover] = useState("");
  const [category, setCategory] = useState(NEWS_CATEGORIES[1]);
  const [date, setDate] = useState(today());
  const [published, setPublished] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setTitle(post?.title ?? "");
    setContent(post?.content ?? "");
    setCover(post?.cover_pic ?? "");
    setCategory((post as NewsItem | null)?.category || NEWS_CATEGORIES[1]);
    setDate(post?.date ?? today());
    setPublished(post?.is_published ?? false);
    setErrors({});
  }, [open, post]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = t("error_title_required");
    if (!date) next.date = t("error_date_required");
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload: Record<string, unknown> = {
      title: title.trim(),
      content,
      cover_pic: cover || null,
      date,
      is_published: published,
    };
    if (resource === "news") payload.category = category;

    save.mutate(
      { id: post?.id, payload: payload as Partial<NewsItem> },
      {
        onSuccess: () => {
          toast.success(post ? t("toast_updated") : t("toast_created"));
          onOpenChange(false);
        },
        onError: (err) => {
          setErrors(apiFieldErrors(err));
          toast.error(apiErrorMessage(err, t("toast_save_failed")));
        },
      }
    );
  };

  const categories = NEWS_CATEGORIES.includes(category) ? NEWS_CATEGORIES : [...NEWS_CATEGORIES, category];

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{post ? tr("edit_title") : tr("create_title")}</DialogTitle>
          <DialogDescription>{tr("form_description")}</DialogDescription>
        </DialogHeader>

        <form id="post-form" onSubmit={submit} className="grid gap-5 md:grid-cols-[1fr_16rem]" noValidate>
          <div className="space-y-4">
            <Field label={t("field_title")} required error={errors.title}>
              {(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              {resource === "news" ? (
                <Field label={t("field_category")} error={errors.category}>
                  {(a) => (
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger {...a} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c} value={c}>
                            {t.has(`categories.${categoryKey(c)}`) ? t(`categories.${categoryKey(c)}`) : c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
              ) : null}
              <Field label={t("field_date")} required error={errors.date}>
                {(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
              </Field>
            </div>
            <Field label={t("field_content")} error={errors.content} hint={t("content_hint")}>
              {(a) => (
                <Textarea {...a} value={content} onChange={(e) => setContent(e.target.value)} rows={9} className="resize-y" />
              )}
            </Field>
          </div>

          <div className="space-y-4">
            <ImageField
              label={t("field_cover")}
              value={cover}
              onChange={setCover}
              purpose={resource === "news" ? "news_cover" : "activity_cover"}
            />
            <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div>
                <Label htmlFor="post-published">{t("field_published")}</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("published_hint")}</p>
              </div>
              <Switch id="post-published" checked={published} onCheckedChange={setPublished} />
            </div>
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="post-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {post ? tCommon("save_changes") : tr("create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
