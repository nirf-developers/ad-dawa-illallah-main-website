"use client";

import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { ClipboardList, ExternalLink, FileText, Lock } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { parseMarkdown } from "@/lib/markdown";
import type { OutlineLesson } from "@/lib/api/learning";
import { lessonMedia } from "./media";
import { useLessonTracker } from "./use-lesson-tracker";
import { VideoPlayer, type PlayerHandle } from "./video-player";

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">{children}</div>;
}

function Notice({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: typeof Lock;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card p-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {body ? <p className="max-w-md text-sm text-muted-foreground">{body}</p> : null}
      {action}
    </div>
  );
}

/** Reading lessons: credits visible time and reports scroll depth (never auto-completes). */
function TextLesson({
  lesson,
  onReadTick,
}: {
  lesson: OutlineLesson;
  onReadTick: (scrollPercent: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => parseMarkdown(lesson.content ?? ""), [lesson.content]);
  const tick = useRef(onReadTick);
  useEffect(() => {
    tick.current = onReadTick;
  });

  useEffect(() => {
    const id = setInterval(() => {
      const el = document.scrollingElement;
      const host = ref.current?.closest("[data-player-scroll]") as HTMLElement | null;
      const scroller = host ?? el;
      const max = scroller ? scroller.scrollHeight - scroller.clientHeight : 0;
      tick.current(max > 0 && scroller ? (100 * scroller.scrollTop) / max : 100);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  if (!html) return null;
  return (
    <article
      ref={ref}
      className="prose-lesson max-w-[72ch] space-y-3 text-[15px] leading-relaxed text-foreground [&_a]:text-primary [&_a]:underline [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc"
      // parseMarkdown escapes HTML and sanitises URLs before producing markup.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function LessonBody({
  courseId,
  lesson,
  playerRef,
  onCompleted,
  onEnded,
}: {
  courseId: number;
  lesson: OutlineLesson;
  playerRef: React.Ref<PlayerHandle>;
  onCompleted?: () => void;
  onEnded?: () => void;
}) {
  const t = useTranslations("learning.player");
  const { onTick, onPause, onReadTick } = useLessonTracker(courseId, lesson, { onCompleted });

  if (lesson.locked) {
    return (
      <Notice
        icon={Lock}
        title={t("locked_title")}
        body={t("locked_body")}
        action={
          <Button asChild variant="outline">
            <Link href="/course">{t("browse_courses")}</Link>
          </Button>
        }
      />
    );
  }

  const media = lessonMedia(lesson);
  const resumeAt =
    lesson.progress.status === "completed" || lesson.progress.progress_percent >= 95
      ? 0
      : lesson.progress.last_position_seconds;

  if (media.kind === "youtube" || media.kind === "file") {
    return (
      <Frame>
        <VideoPlayer
          ref={playerRef}
          source={media}
          title={lesson.title}
          startAt={resumeAt}
          onTick={onTick}
          onPause={onPause}
          onEnded={onEnded}
        />
      </Frame>
    );
  }

  if (media.kind === "pdf") {
    return (
      <div className="space-y-3">
        <div className="relative h-[70vh] min-h-96 w-full overflow-hidden rounded-lg border bg-card">
          <iframe src={media.url} title={lesson.title} className="absolute inset-0 size-full" />
        </div>
        <Button asChild variant="outline" size="sm">
          <a href={media.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden />
            {t("open_pdf")}
          </a>
        </Button>
        {lesson.content ? <TextLesson lesson={lesson} onReadTick={onReadTick} /> : null}
      </div>
    );
  }

  if (lesson.content_type === "text" || lesson.content) {
    return <TextLesson lesson={lesson} onReadTick={onReadTick} />;
  }

  if (lesson.content_type === "assignment" || lesson.content_type === "exam" || lesson.content_type === "quiz") {
    const href = lesson.content_type === "exam" ? "/exams" : "/assignments";
    return (
      <Notice
        icon={ClipboardList}
        title={t(`activity_${lesson.content_type}_title`)}
        body={t("activity_body")}
        action={
          <Button asChild>
            <Link href={href}>{t("open_activity")}</Link>
          </Button>
        }
      />
    );
  }

  return <Notice icon={FileText} title={t("empty_title")} body={t("empty_body")} />;
}
