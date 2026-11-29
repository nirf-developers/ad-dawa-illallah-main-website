"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Bold,
  CheckCircle2,
  Code2,
  Eye,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  PenLine,
  Quote,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import type { CourseContent, CourseModule } from "@/lib/api/course-modules";
import { useCourseContentStore } from "@/store/course-content-store";
import { parseMarkdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage } from "@/components/academics-admin/utils";

type ToolbarItem = { icon: React.ReactNode; action: string; sep?: boolean };

const TOOLBAR: ToolbarItem[] = [
  { icon: <Heading1 className="size-3.5" />, action: "h1" },
  { icon: <Heading2 className="size-3.5" />, action: "h2" },
  { icon: <Heading3 className="size-3.5" />, action: "h3" },
  { icon: <Bold className="size-3.5" />, action: "bold", sep: true },
  { icon: <Italic className="size-3.5" />, action: "italic" },
  { icon: <List className="size-3.5" />, action: "list", sep: true },
  { icon: <ListOrdered className="size-3.5" />, action: "olist" },
  { icon: <Quote className="size-3.5" />, action: "quote" },
  { icon: <Code2 className="size-3.5" />, action: "code", sep: true },
  { icon: <Link2 className="size-3.5" />, action: "link" },
  { icon: <Minus className="size-3.5" />, action: "divider" },
];

function MarkdownEditor({ value, onChange }: { value: string; onChange: (val: string) => void }) {
  const t = useTranslations("academicsAdmin.content");
  const [tab, setTab] = useState<"write" | "preview">("write");
  const ref = useRef<HTMLTextAreaElement>(null);

  const insert = useCallback(
    (action: string) => {
      const ta = ref.current;
      if (!ta) return;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const selected = value.substring(start, end);
      const sample = t("md_sample");
      let replacement = selected;
      switch (action) {
        case "bold": replacement = `**${selected || sample}**`; break;
        case "italic": replacement = `*${selected || sample}*`; break;
        case "h1": replacement = `# ${selected || sample}`; break;
        case "h2": replacement = `## ${selected || sample}`; break;
        case "h3": replacement = `### ${selected || sample}`; break;
        case "list": replacement = `- ${selected || sample}`; break;
        case "olist": replacement = `1. ${selected || sample}`; break;
        case "quote": replacement = `> ${selected || sample}`; break;
        case "code": replacement = `\`\`\`\n${selected || sample}\n\`\`\``; break;
        case "link": replacement = `[${selected || sample}](https://example.com)`; break;
        case "divider": replacement = `\n---\n`; break;
      }
      onChange(value.substring(0, start) + replacement + value.substring(end));
      setTimeout(() => {
        ta.focus();
        const pos = start + replacement.length;
        ta.setSelectionRange(pos, pos);
      }, 0);
    },
    [value, onChange, t]
  );

  const tabBtn = (id: "write" | "preview", icon: React.ReactNode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={cn(
        "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
        tab === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="flex h-full min-h-80 flex-col overflow-hidden rounded-lg border bg-background">
      <div className="flex items-center justify-between border-b bg-muted/30 px-3 py-2">
        <div role="tablist" className="flex items-center gap-1 rounded-lg bg-muted p-0.5">
          {tabBtn("write", <PenLine className="size-3" aria-hidden />, t("write"))}
          {tabBtn("preview", <Eye className="size-3" aria-hidden />, t("preview"))}
        </div>
        <span className="tabular text-xs text-muted-foreground">
          {t("word_count", { words: value.split(/\s+/).filter(Boolean).length, chars: value.length })}
        </span>
      </div>
      {tab === "write" ? (
        <>
          <div className="flex flex-wrap items-center gap-px border-b px-2 py-1">
            {TOOLBAR.map((item) => (
              <span key={item.action} className="flex items-center">
                {item.sep ? <span className="mx-1 inline-block h-4 w-px bg-border" aria-hidden /> : null}
                <button
                  type="button"
                  title={t(`md_${item.action}`)}
                  aria-label={t(`md_${item.action}`)}
                  onClick={() => insert(item.action)}
                  className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {item.icon}
                </button>
              </span>
            ))}
          </div>
          <Textarea
            ref={ref}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={t("lesson_body")}
            placeholder={t("md_placeholder")}
            className="min-h-0 flex-1 resize-none rounded-none border-0 bg-transparent p-4 font-mono text-sm leading-relaxed focus-visible:ring-0"
          />
        </>
      ) : (
        <div className="flex-1 overflow-y-auto p-5">
          {value.trim() ? (
            <div className="prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: parseMarkdown(value) }} />
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">{t("nothing_to_preview")}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function ContentFormDialog({
  open,
  onOpenChange,
  module,
  contentToEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  module: CourseModule;
  contentToEdit?: CourseContent | null;
}) {
  const t = useTranslations("academicsAdmin.content");
  const tc = useTranslations("academicsAdmin.common");
  const tv = useTranslations("academicsAdmin.validation");
  const addContent = useCourseContentStore((s) => s.addContent);
  const editContent = useCourseContentStore((s) => s.editContent);
  const [saving, setSaving] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        title: z.string().min(1, tv("required")),
        content_type: z.enum(["video", "text"]),
        content: z.string().optional(),
        file_url: z.string().optional(),
        duration_minutes: z.number().min(0).optional(),
        order: z.number().int().min(0),
        is_free: z.boolean(),
      }),
    [tv]
  );
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: "", content_type: "video", content: "", file_url: "", duration_minutes: undefined, order: 0, is_free: false },
  });

  const contentType = form.watch("content_type");

  useEffect(() => {
    if (!open) return;
    if (contentToEdit) {
      form.reset({
        title: contentToEdit.title,
        content_type: contentToEdit.content_type === "video" ? "video" : "text",
        content: contentToEdit.content || "",
        file_url: contentToEdit.file_url || "",
        duration_minutes: contentToEdit.duration_minutes || undefined,
        order: contentToEdit.order,
        is_free: contentToEdit.is_free,
      });
    } else {
      form.reset({
        title: "",
        content_type: "video",
        content: "",
        file_url: "",
        duration_minutes: undefined,
        // (module, order) is unique: count+1 collides once a lesson has been deleted.
        order: (module.contents ?? []).reduce((max, c) => Math.max(max, c.order + 1), (module.contents_count || 0) + 1),
        is_free: false,
      });
    }
  }, [contentToEdit, module, form, open]);

  const onSubmit = async (values: Values) => {
    if (values.content_type === "video" && !values.file_url?.trim()) {
      form.setError("file_url", { message: tv("required") });
      return;
    }
    setSaving(true);
    try {
      const payload = { ...values, module: module.id, content: values.content || "", file_url: values.file_url || "" };
      if (contentToEdit) await editContent(module.id, contentToEdit.id, payload);
      else await addContent(module.id, payload);
      toast.success(contentToEdit ? t("toast_lesson_updated") : t("toast_lesson_created"));
      onOpenChange(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_save")));
    } finally {
      setSaving(false);
    }
  };

  const typeBtn = (value: "video" | "text", icon: React.ReactNode, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={contentType === value}
      onClick={() => form.setValue("content_type", value)}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        contentType === value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[94vh] max-h-[94vh] w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex h-full flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b bg-card px-5 py-3.5 pr-12">
              <div className="min-w-0">
                <DialogTitle className="text-sm font-semibold">{contentToEdit ? t("edit_lesson") : t("new_lesson")}</DialogTitle>
                <DialogDescription className="truncate text-xs">{t("in_module", { name: module.title })}</DialogDescription>
              </div>
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCircle2 aria-hidden />}
                {contentToEdit ? tc("save_changes") : t("save_lesson")}
              </Button>
            </div>

            <div className="flex flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
              <aside className="shrink-0 space-y-5 border-b bg-muted/20 p-5 md:w-80 md:overflow-y-auto md:border-r md:border-b-0">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t("lesson_title")} <span className="text-destructive" aria-hidden>*</span>
                      </FormLabel>
                      <FormControl>
                        <Input placeholder={t("lesson_title_placeholder")} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-1.5">
                  <span className="text-sm font-medium" id="lesson-type-label">{t("content_type")}</span>
                  <div role="radiogroup" aria-labelledby="lesson-type-label" className="flex gap-1 rounded-lg border bg-muted/40 p-1">
                    {typeBtn("video", <Video className="size-4" aria-hidden />, t("type_video"))}
                    {typeBtn("text", <FileText className="size-4" aria-hidden />, t("type_text"))}
                  </div>
                </div>

                {contentType === "video" ? (
                  <div className="space-y-4 rounded-lg border bg-info-soft/40 p-4">
                    <FormField
                      control={form.control}
                      name="file_url"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t("video_url")} <span className="text-destructive" aria-hidden>*</span>
                          </FormLabel>
                          <FormControl>
                            <Input placeholder="https://www.youtube.com/watch?v=…" inputMode="url" {...field} />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">{t("video_hint")}</p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="duration_minutes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("duration")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min={0}
                              className="max-w-32"
                              value={field.value ?? ""}
                              onChange={(e) => field.onChange(e.target.value === "" ? undefined : Number(e.target.value))}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ) : (
                  <p className="rounded-lg border bg-success-soft/40 p-4 text-xs text-muted-foreground">{t("text_hint")}</p>
                )}

                <FormField
                  control={form.control}
                  name="order"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("order")}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          className="max-w-24"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? 0 : Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="is_free"
                  render={({ field }) => (
                    <FormItem className="flex items-start gap-3 rounded-md border bg-background p-3">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} className="mt-0.5" />
                      </FormControl>
                      <div>
                        <FormLabel className="cursor-pointer">{t("free_preview")}</FormLabel>
                        <p className="text-xs text-muted-foreground">{t("free_preview_hint")}</p>
                      </div>
                    </FormItem>
                  )}
                />
              </aside>

              <main className="flex min-h-96 flex-1 flex-col overflow-hidden bg-background p-4">
                {contentType === "text" ? (
                  <FormField
                    control={form.control}
                    name="content"
                    render={({ field }) => (
                      <FormItem className="flex flex-1 flex-col overflow-hidden">
                        <FormControl>
                          <MarkdownEditor value={field.value || ""} onChange={field.onChange} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                    <span className="flex size-14 items-center justify-center rounded-xl bg-info-soft text-info">
                      <Video className="size-6" aria-hidden />
                    </span>
                    <p className="font-medium text-foreground">{t("video_lesson")}</p>
                    <p className="max-w-xs text-sm">{t("video_lesson_hint")}</p>
                  </div>
                )}
              </main>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
