"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bookmark as BookmarkIcon, CheckCircle2, ChevronRight, Circle, ClipboardList, FileText, Lock, PlayCircle, Search,
} from "lucide-react";

import type { CourseOutline, LessonType, OutlineLesson } from "@/lib/api/learning";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export function LessonTypeIcon({ type, className }: { type: LessonType; className?: string }) {
  if (type === "video") return <PlayCircle className={className} aria-hidden />;
  if (type === "text") return <FileText className={className} aria-hidden />;
  return <ClipboardList className={className} aria-hidden />;
}

function StatusIcon({ lesson }: { lesson: OutlineLesson }) {
  const t = useTranslations("learning.player");
  if (lesson.locked) return <Lock className="size-4 text-muted-foreground" aria-label={t("locked")} />;
  if (lesson.progress.status === "completed")
    return <CheckCircle2 className="size-4 text-success" aria-label={t("status_completed")} />;
  if (lesson.progress.status === "in_progress") {
    const p = lesson.progress.progress_percent;
    return (
      <span
        className="relative inline-flex size-4 items-center justify-center"
        aria-label={t("status_in_progress_pct", { percent: p })}
        role="img"
      >
        <svg viewBox="0 0 16 16" className="size-4 -rotate-90" aria-hidden>
          <circle cx="8" cy="8" r="6.5" className="fill-none stroke-border" strokeWidth="2" />
          <circle
            cx="8" cy="8" r="6.5" className="fill-none stroke-primary" strokeWidth="2"
            strokeDasharray={`${(Math.max(p, 8) / 100) * 40.8} 40.8`} strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  return <Circle className="size-4 text-border" aria-label={t("status_not_started")} />;
}

export function OutlineSidebar({
  outline,
  activeId,
  bookmarked,
  onSelect,
}: {
  outline: CourseOutline;
  activeId: number | null;
  bookmarked: Set<number>;
  onSelect: (lesson: OutlineLesson) => void;
}) {
  const t = useTranslations("learning.player");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const q = query.trim().toLowerCase();

  const modules = q
    ? outline.modules
        .map((m) => ({ ...m, lessons: m.lessons.filter((l) => l.title.toLowerCase().includes(q)) }))
        .filter((m) => m.lessons.length)
    : outline.modules;

  const { summary } = outline;

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 space-y-3 border-b p-4">
        <div>
          <p className="font-mono text-xs text-muted-foreground">{outline.course.code}</p>
          <h2 className="line-clamp-2 text-sm font-semibold text-foreground">{outline.course.title}</h2>
        </div>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">
              {t("lessons_done", { done: summary.completed_lessons, total: summary.total_lessons })}
            </span>
            <span className="font-semibold tabular-nums text-foreground">{summary.percent}%</span>
          </div>
          <Progress value={summary.percent} aria-label={t("course_progress")} className="h-1.5" />
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search_lessons")}
            aria-label={t("search_lessons")}
            className="h-8 w-full rounded-md border bg-background pl-8 pr-2 text-xs outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        </div>
      </div>

      <nav aria-label={t("outline")} className="min-h-0 flex-1 overflow-y-auto">
        {modules.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">{t("no_match")}</p>
        ) : (
          <ol>
            {modules.map((m, mi) => {
              const open = q ? true : !collapsed.has(m.id);
              const done = m.total > 0 && m.completed === m.total;
              return (
                <li key={m.id} className="border-b last:border-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => {
                        const next = new Set(prev);
                        if (next.has(m.id)) next.delete(m.id);
                        else next.add(m.id);
                        return next;
                      })
                    }
                    aria-expanded={open}
                    className="flex w-full items-start gap-2 px-4 py-3 text-left transition-colors hover:bg-accent/50"
                  >
                    <ChevronRight
                      className={cn("mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {t("module_n", { n: mi + 1 })}
                      </span>
                      <span className="block text-sm font-medium leading-snug text-foreground">{m.title}</span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                          <span
                            className={cn("block h-full rounded-full", done ? "bg-success" : "bg-primary")}
                            style={{ width: `${m.total ? (100 * m.completed) / m.total : 0}%` }}
                          />
                        </span>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {m.completed}/{m.total}
                        </span>
                      </span>
                    </span>
                  </button>
                  {open && (
                    <ol className="pb-2">
                      {m.lessons.map((l) => {
                        const active = l.id === activeId;
                        return (
                          <li key={l.id}>
                            <button
                              type="button"
                              onClick={() => onSelect(l)}
                              aria-current={active ? "true" : undefined}
                              className={cn(
                                "flex w-full items-start gap-3 border-l-2 py-2 pl-[2.125rem] pr-4 text-left transition-colors",
                                active ? "border-primary bg-accent" : "border-transparent hover:bg-accent/50"
                              )}
                            >
                              <span className="mt-0.5 shrink-0">
                                <StatusIcon lesson={l} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span
                                  className={cn(
                                    "line-clamp-2 text-[13px] leading-snug",
                                    active ? "font-medium text-foreground" : "text-foreground/90"
                                  )}
                                >
                                  {l.title}
                                </span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                  <LessonTypeIcon type={l.content_type} className="size-3" />
                                  {t(`type_${l.content_type}`)}
                                  {l.duration_minutes ? <span className="tabular-nums">· {t("minutes", { n: l.duration_minutes })}</span> : null}
                                  {l.is_free && outline.access === "preview" ? (
                                    <span className="rounded bg-info-soft px-1 text-info">{t("free_preview")}</span>
                                  ) : null}
                                  {bookmarked.has(l.id) ? (
                                    <BookmarkIcon className="size-3 fill-current text-primary" aria-label={t("bookmarked")} />
                                  ) : null}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </nav>
    </div>
  );
}
