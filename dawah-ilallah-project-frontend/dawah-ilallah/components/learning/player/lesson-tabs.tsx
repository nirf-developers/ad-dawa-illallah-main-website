"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, ExternalLink, Link2, NotebookPen, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { LessonQA } from "@/components/engagement/lesson-qa";
import { useConfirm } from "@/components/providers/confirm-provider";
import { parseMarkdown } from "@/lib/markdown";
import { useLessonNotes, useNoteMutations } from "@/lib/queries/learning";
import type { LessonNote, OutlineLesson } from "@/lib/api/learning";
import { extractLinks, formatClock, lessonMedia } from "./media";

function Overview({ lesson, courseDescription }: { lesson: OutlineLesson; courseDescription: string }) {
  const t = useTranslations("learning.tabs");
  const html = useMemo(() => parseMarkdown(lesson.content ?? ""), [lesson.content]);
  const showBody = html && lesson.content_type !== "text";
  return (
    <div className="max-w-[72ch] space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{t("about_lesson")}</h3>
        {showBody ? (
          <div
            className="mt-2 space-y-2 text-sm leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline"
            // parseMarkdown escapes HTML and sanitises URLs before producing markup.
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">{t("no_description")}</p>
        )}
      </div>
      {courseDescription ? (
        <div>
          <h3 className="text-sm font-semibold text-foreground">{t("about_course")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{courseDescription}</p>
        </div>
      ) : null}
    </div>
  );
}

function NoteRow({
  note,
  onSeek,
  canSeek,
  contentId,
}: {
  note: LessonNote;
  onSeek: (s: number) => void;
  canSeek: boolean;
  contentId: number;
}) {
  const t = useTranslations("learning.tabs");
  const confirm = useConfirm();
  const { update, remove } = useNoteMutations(contentId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);

  const save = () => {
    const body = draft.trim();
    if (!body) return;
    update.mutate(
      { id: note.id, body },
      { onSuccess: () => setEditing(false), onError: () => toast.error(t("note_save_error")) }
    );
  };

  const del = async () => {
    if (!(await confirm({ title: t("delete_note_title"), description: t("delete_note_body"), destructive: true }))) return;
    remove.mutate(note.id, { onError: () => toast.error(t("note_delete_error")) });
  };

  return (
    <li className="rounded-lg border bg-card p-3">
      <div className="flex items-start gap-3">
        {note.video_seconds != null ? (
          <button
            type="button"
            disabled={!canSeek}
            onClick={() => onSeek(note.video_seconds as number)}
            aria-label={t("jump_to", { time: formatClock(note.video_seconds) })}
            className="shrink-0 rounded-md bg-accent px-2 py-1 font-mono text-xs font-medium tabular-nums text-accent-foreground transition-colors enabled:hover:bg-accent/70 disabled:opacity-60"
          >
            {formatClock(note.video_seconds)}
          </button>
        ) : null}
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="space-y-2">
              <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={5000} aria-label={t("edit_note")} />
              <div className="flex gap-2">
                <Button size="sm" onClick={save} disabled={update.isPending || !draft.trim()}>
                  {t("save")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDraft(note.body);
                    setEditing(false);
                  }}
                >
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap break-words text-sm text-foreground">{note.body}</p>
          )}
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-0.5">
            <Button size="icon" variant="ghost" className="size-8" onClick={() => setEditing(true)} aria-label={t("edit_note")}>
              <Pencil aria-hidden />
            </Button>
            <Button size="icon" variant="ghost" className="size-8" onClick={del} aria-label={t("delete_note_title")}>
              <Trash2 aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function Notes({
  lesson,
  isMedia,
  getTime,
  onSeek,
}: {
  lesson: OutlineLesson;
  isMedia: boolean;
  getTime: () => number;
  onSeek: (s: number) => void;
}) {
  const t = useTranslations("learning.tabs");
  const { data, isPending, isError, refetch } = useLessonNotes(lesson.id);
  const { create } = useNoteMutations(lesson.id);
  const [body, setBody] = useState("");
  const [stamp, setStamp] = useState(true);

  const add = () => {
    const text = body.trim();
    if (!text) return;
    create.mutate(
      { body: text, video_seconds: isMedia && stamp ? Math.floor(getTime()) : null },
      { onSuccess: () => setBody(""), onError: () => toast.error(t("note_save_error")) }
    );
  };

  return (
    <div className="max-w-2xl space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="space-y-2"
      >
        <label htmlFor="new-note" className="sr-only">
          {t("add_note")}
        </label>
        <Textarea
          id="new-note"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              add();
            }
          }}
          rows={3}
          maxLength={5000}
          placeholder={t("note_placeholder")}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isMedia ? (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={stamp} onCheckedChange={(v) => setStamp(v === true)} />
              {t("stamp_time")}
            </label>
          ) : (
            <span />
          )}
          <Button type="submit" size="sm" disabled={create.isPending || !body.trim()}>
            <NotebookPen aria-hidden />
            {t("add_note")}
          </Button>
        </div>
      </form>

      {isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t("notes_error")}{" "}
          <button type="button" className="underline" onClick={() => refetch()}>
            {t("retry")}
          </button>
        </p>
      ) : !data.length ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t("no_notes")}</p>
      ) : (
        <ul className="space-y-2">
          {data.map((n) => (
            <NoteRow key={n.id} note={n} onSeek={onSeek} canSeek={isMedia} contentId={lesson.id} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Resources({ lesson }: { lesson: OutlineLesson }) {
  const t = useTranslations("learning.tabs");
  const media = lessonMedia(lesson);
  const links = useMemo(() => extractLinks(lesson.content), [lesson.content]);
  const file = lesson.file_url?.trim();
  const hasFile = !!file && media.kind !== "youtube";

  if (!hasFile && !links.length) {
    return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{t("no_resources")}</p>;
  }
  return (
    <ul className="max-w-2xl divide-y rounded-lg border bg-card">
      {hasFile && (
        <li>
          <a
            href={file}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 text-sm transition-colors hover:bg-accent/50"
          >
            <Download className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">{t("lesson_file")}</span>
            <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden />
          </a>
        </li>
      )}
      {links.map((l) => (
        <li key={l.url}>
          <a
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 text-sm transition-colors hover:bg-accent/50"
          >
            <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-foreground">{l.title}</span>
            <ExternalLink className="size-3.5 text-muted-foreground" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function LessonTabs({
  lesson,
  courseDescription,
  getTime,
  onSeek,
}: {
  lesson: OutlineLesson;
  courseDescription: string;
  getTime: () => number;
  onSeek: (s: number) => void;
}) {
  const t = useTranslations("learning.tabs");
  const isMedia = ["youtube", "file"].includes(lessonMedia(lesson).kind);

  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b bg-transparent p-0">
        {(["overview", "notes", "resources", "qa"] as const).map((v) => (
          <TabsTrigger
            key={v}
            value={v}
            className="flex-none rounded-none border-b-2 border-transparent px-3 py-2 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
          >
            {t(`tab_${v}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="pt-5">
        <TabsContent value="overview">
          <Overview lesson={lesson} courseDescription={courseDescription} />
        </TabsContent>
        <TabsContent value="notes">
          <Notes lesson={lesson} isMedia={isMedia} getTime={getTime} onSeek={onSeek} />
        </TabsContent>
        <TabsContent value="resources">
          <Resources lesson={lesson} />
        </TabsContent>
        <TabsContent value="qa">
          <LessonQA contentId={lesson.id} />
        </TabsContent>
      </div>
    </Tabs>
  );
}
