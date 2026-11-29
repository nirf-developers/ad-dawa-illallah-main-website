"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ArrowLeft, ArrowRight, Bookmark as BookmarkIcon, CheckCircle2, CircleAlert, GraduationCap, ListVideo,
  Lock, Maximize2, Minimize2, RotateCcw, SearchX,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StateView } from "@/components/app-shell/state-view";
import { useBookmarks, useCourseOutline, useToggleBookmark, useToggleComplete } from "@/lib/queries/learning";
import type { OutlineLesson } from "@/lib/api/learning";
import { cn } from "@/lib/utils";
import { LessonBody } from "./lesson-body";
import { LessonTabs } from "./lesson-tabs";
import { OutlineSidebar } from "./outline-sidebar";
import type { PlayerHandle } from "./video-player";

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
};

function PlayerSkeleton() {
  return (
    <div className="grid h-full lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-4 p-4 md:p-6">
        <Skeleton className="aspect-video w-full rounded-lg" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </div>
      <div className="hidden space-y-3 border-l p-4 lg:block">
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-2 w-full" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function CoursePlayer({ courseId, initialLessonId }: { courseId: number; initialLessonId?: number }) {
  const t = useTranslations("learning.player");
  const { data: outline, isPending, isError, error, refetch } = useCourseOutline(courseId);
  const { data: bookmarks } = useBookmarks(courseId);
  const toggleBookmark = useToggleBookmark(courseId);
  const toggleComplete = useToggleComplete(courseId);

  const [selectedId, setSelectedId] = useState<number | null>(initialLessonId ?? null);
  const [theater, setTheater] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const playerRef = useRef<PlayerHandle>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const lessons = useMemo(() => outline?.modules.flatMap((m) => m.lessons) ?? [], [outline]);

  // Resume where the learner left off unless a lesson was requested explicitly.
  const lesson: OutlineLesson | null = useMemo(() => {
    if (!lessons.length) return null;
    const byId = (id: number | null | undefined) => lessons.find((l) => l.id === id);
    return (
      byId(selectedId) ??
      byId(outline?.summary.next_lesson?.id) ??
      lessons.find((l) => !l.locked) ??
      lessons[0]
    );
  }, [lessons, selectedId, outline]);

  const index = lesson ? lessons.findIndex((l) => l.id === lesson.id) : -1;
  const prev = index > 0 ? lessons[index - 1] : null;
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const bookmarkRow = lesson ? bookmarks?.find((b) => b.content === lesson.id) : undefined;
  const bookmarkedIds = useMemo(() => new Set((bookmarks ?? []).map((b) => b.content)), [bookmarks]);

  const select = useCallback((l: OutlineLesson) => {
    setSelectedId(l.id);
    setSheetOpen(false);
    scrollRef.current?.scrollTo({ top: 0 });
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", String(l.id));
    window.history.replaceState(null, "", url);
  }, []);

  const toggleDone = useCallback(() => {
    if (!lesson || lesson.locked) return;
    const completed = lesson.progress.status !== "completed";
    toggleComplete.mutate(
      { contentId: lesson.id, completed },
      {
        onSuccess: () => completed && toast.success(t("marked_complete")),
        onError: () => toast.error(t("progress_error")),
      }
    );
  }, [lesson, toggleComplete, t]);

  const toggleMark = useCallback(() => {
    if (!lesson) return;
    toggleBookmark.mutate(
      { contentId: lesson.id, bookmarkId: bookmarkRow?.id },
      { onError: () => toast.error(t("bookmark_error")) }
    );
  }, [lesson, bookmarkRow, toggleBookmark, t]);

  // Keyboard shortcuts (ignored while typing or with modifier keys).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === "n" && next) select(next);
      else if (key === "p" && prev) select(prev);
      else if (key === "m") toggleDone();
      else if (key === "b") toggleMark();
      else if (key === "t") setTheater((v) => !v);
      else if (key === " " && playerRef.current && !(e.target as HTMLElement | null)?.closest("button,a,summary")) {
        e.preventDefault();
        playerRef.current.togglePlay();
      } else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, select, toggleDone, toggleMark]);

  if (isPending) return <PlayerSkeleton />;

  if (isError || !outline) {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403) {
      return (
        <StateView
          icon={Lock}
          title={t("not_enrolled_title")}
          description={t("not_enrolled_body")}
          actions={
            <Button asChild>
              <Link href="/course">{t("browse_courses")}</Link>
            </Button>
          }
        />
      );
    }
    if (status === 404) {
      return (
        <StateView
          icon={SearchX}
          title={t("not_found_title")}
          description={t("not_found_body")}
          actions={
            <Button asChild variant="outline">
              <Link href="/dashboard">{t("back_home")}</Link>
            </Button>
          }
        />
      );
    }
    return (
      <StateView
        tone="danger"
        icon={CircleAlert}
        title={t("error_title")}
        description={t("error_body")}
        actions={
          <Button variant="outline" onClick={() => refetch()}>
            <RotateCcw aria-hidden />
            {t("retry")}
          </Button>
        }
      />
    );
  }

  if (!lesson) {
    return (
      <StateView
        icon={ListVideo}
        title={t("no_lessons_title")}
        description={t("no_lessons_body")}
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard">{t("back_home")}</Link>
          </Button>
        }
      />
    );
  }

  const done = lesson.progress.status === "completed";
  const sidebar = (
    <OutlineSidebar outline={outline} activeId={lesson.id} bookmarked={bookmarkedIds} onSelect={select} />
  );
  const courseDone = outline.summary.total_lessons > 0 && outline.summary.percent === 100;

  return (
    <div className={cn("grid h-full", !theater && "lg:grid-cols-[minmax(0,1fr)_22rem]")}>
      <div ref={scrollRef} data-player-scroll className="min-w-0 overflow-y-auto">
        <div className={cn("mx-auto w-full space-y-5 p-4 md:p-6", theater ? "max-w-5xl" : "max-w-4xl")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button asChild variant="ghost" size="sm" className="-ml-2">
              <Link href="/dashboard">
                <ArrowLeft aria-hidden />
                {t("back_home")}
              </Link>
            </Button>
            <div className="flex items-center gap-1">
              <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="sm" className="lg:hidden">
                    <ListVideo aria-hidden />
                    {t("lessons")}
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-[22rem] max-w-[90vw] gap-0 p-0">
                  <SheetHeader className="sr-only">
                    <SheetTitle>{t("outline")}</SheetTitle>
                    <SheetDescription>{outline.course.title}</SheetDescription>
                  </SheetHeader>
                  {sidebar}
                </SheetContent>
              </Sheet>
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:inline-flex"
                onClick={() => setTheater((v) => !v)}
                aria-pressed={theater}
                aria-label={t("theater")}
                title={`${t("theater")} (T)`}
              >
                {theater ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              </Button>
            </div>
          </div>

          {outline.access === "preview" && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-info/30 bg-info-soft p-3 text-sm text-foreground"
            >
              <span>{t("preview_notice")}</span>
              <Button asChild size="sm" variant="outline">
                <Link href="/course">{t("browse_courses")}</Link>
              </Button>
            </div>
          )}

          <LessonBody
            key={`body-${lesson.id}`}
            courseId={courseId}
            lesson={lesson}
            playerRef={playerRef}
            onCompleted={() => toast.success(t("lesson_completed"))}
            onEnded={() => undefined}
          />

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold leading-snug text-foreground">{lesson.title}</h1>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("lesson_position", { n: index + 1, total: lessons.length })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleMark}
                aria-pressed={!!bookmarkRow}
                disabled={toggleBookmark.isPending}
                title={`${t("bookmark")} (B)`}
              >
                <BookmarkIcon className={cn(bookmarkRow && "fill-current text-primary")} aria-hidden />
                {bookmarkRow ? t("bookmarked") : t("bookmark")}
              </Button>
              {!lesson.locked && (
                <Button
                  variant={done ? "secondary" : "default"}
                  size="sm"
                  onClick={toggleDone}
                  disabled={toggleComplete.isPending}
                  aria-pressed={done}
                  title={`${done ? t("mark_incomplete") : t("mark_complete")} (M)`}
                >
                  <CheckCircle2 aria-hidden />
                  {done ? t("completed") : t("mark_complete")}
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-y py-3">
            <Button variant="ghost" size="sm" disabled={!prev} onClick={() => prev && select(prev)} title={`${t("previous")} (P)`}>
              <ArrowLeft aria-hidden />
              {t("previous")}
            </Button>
            <Button variant="ghost" size="sm" disabled={!next} onClick={() => next && select(next)} title={`${t("next")} (N)`}>
              {t("next")}
              <ArrowRight aria-hidden />
            </Button>
          </div>

          {courseDone && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/30 bg-success-soft p-4">
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                <GraduationCap className="size-5 text-success" aria-hidden />
                {t("course_done")}
              </span>
              <Button asChild size="sm" variant="outline">
                <Link href="/certificates">{t("view_certificates")}</Link>
              </Button>
            </div>
          )}

          <LessonTabs
            key={`tabs-${lesson.id}`}
            lesson={lesson}
            courseDescription={outline.course.description}
            getTime={() => playerRef.current?.currentTime() ?? 0}
            onSeek={(s) => playerRef.current?.seek(s)}
          />

          <p className="hidden text-xs text-muted-foreground md:block">{t("shortcuts_hint")}</p>
        </div>
      </div>

      {!theater && <aside className="hidden min-h-0 border-l bg-card lg:block">{sidebar}</aside>}
    </div>
  );
}
