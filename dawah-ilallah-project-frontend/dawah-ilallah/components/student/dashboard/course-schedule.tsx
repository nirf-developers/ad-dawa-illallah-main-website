"use client";

import React, { useEffect, useState } from "react";
import { getMyCourses } from "@/lib/api/enrollments";
import { listClassSessions, ClassSession } from "@/lib/api/scheduling";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Clock, MapPin, CalendarDays, Loader2, BookOpen } from "lucide-react";

/* ─── Types ─── */
type EnrichedSession = ClassSession & {
  courseName?: string;
  courseId?: number;
};

type DaySchedule = {
  date: Date;
  label: string;
  shortLabel: string;
  isToday: boolean;
  sessions: EnrichedSession[];
};

/* ─── Helpers ─── */
const CLASS_TYPE_COLORS: Record<string, string> = {
  lecture:  "bg-blue-500/10  text-blue-600  border-blue-200  dark:border-blue-900/60",
  exam:     "bg-red-500/10   text-red-600   border-red-200   dark:border-red-900/60",
  workshop: "bg-violet-500/10 text-violet-600 border-violet-200 dark:border-violet-900/60",
  other:    "bg-muted        text-muted-foreground border-border",
};

const CLASS_TYPE_BG: Record<string, string> = {
  lecture:  "bg-blue-500",
  exam:     "bg-red-500",
  workshop: "bg-violet-500",
  other:    "bg-muted-foreground",
};

function formatTime(t: string) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`;
}

/** Returns the next N days starting from today */
function getNextDays(n: number): Date[] {
  const days: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push(d);
  }
  return days;
}

/* ─── Session chip ─── */
function SessionChip({ session }: { session: EnrichedSession }) {
  const color = CLASS_TYPE_COLORS[session.class_type] ?? CLASS_TYPE_COLORS.other;
  const dot   = CLASS_TYPE_BG[session.class_type]   ?? CLASS_TYPE_BG.other;

  return (
    <div
      className={cn(
        "flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-left transition-colors hover:brightness-105",
        color
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", dot)} />
        <span className="text-[11px] font-semibold uppercase tracking-wide opacity-70">
          {session.class_type}
        </span>
      </div>

      <p className="text-sm font-semibold leading-tight line-clamp-2">
        {session.topic || "Class Session"}
      </p>

      {session.courseName && (
        <p className="text-[11px] opacity-70 line-clamp-1">{session.courseName}</p>
      )}

      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-0.5">
        <span className="flex items-center gap-1 text-[11px] opacity-80">
          <Clock size={10} />
          {formatTime(session.start_time)} – {formatTime(session.end_time)}
        </span>
        {session.location && (
          <span className="flex items-center gap-1 text-[11px] opacity-80">
            <MapPin size={10} />
            {session.location}
          </span>
        )}
      </div>
    </div>
  );
}

/* ─── Main Component ─── */
export default function CourseSchedule() {
  const [schedule, setSchedule] = useState<DaySchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      try {
        const days = getNextDays(7);
        const today = days[0];
        const endDate = days[days.length - 1];

        const todayStr  = today.toISOString().split("T")[0];
        const endStr    = endDate.toISOString().split("T")[0];

        // Get enrolled courses
        const enrollData  = await getMyCourses("active");
        const enrollments = enrollData?.results ?? [];

        // Collect all sessions over the next 7 days
        const allSessions: EnrichedSession[] = [];

        await Promise.all(
          enrollments.map(async (enrollment) => {
            const offeringId  = enrollment.course_offering.id;
            const courseName  = enrollment.course_offering.course?.title;
            const courseId    = enrollment.course_offering.course?.id;

            try {
              const data = await listClassSessions({
                course_offering: offeringId,
                session_date_after: todayStr,
                session_date_before: endStr,
                status: "scheduled",
                ordering: "session_date,start_time",
                page_size: 50,
              });

              const sessions = data?.results ?? [];
              sessions.forEach((s) =>
                allSessions.push({ ...s, courseName, courseId })
              );
            } catch {
              /* skip on error */
            }
          })
        );

        if (cancelled) return;

        // Map sessions into day buckets
        const built: DaySchedule[] = days.map((date) => {
          const dateStr = date.toISOString().split("T")[0];
          const daySessions = allSessions
            .filter((s) => s.session_date === dateStr)
            .sort((a, b) => a.start_time.localeCompare(b.start_time));

          const isToday = date.toISOString().split("T")[0] === todayStr;
          const shortLabel = date.toLocaleDateString("en-US", { weekday: "short" });
          const label = date.toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
          });

          return { date, label, shortLabel, isToday, sessions: daySessions };
        });

        setSchedule(built);
      } catch {
        setSchedule([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, []);

  const totalSessions = schedule.reduce((sum, d) => sum + d.sessions.length, 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold tracking-tight">Weekly Schedule</h2>
        </div>
        {!isLoading && (
          <span className="text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-full">
            {totalSessions} session{totalSessions !== 1 ? "s" : ""} this week
          </span>
        )}
      </div>

      {isLoading ? (
        /* Skeleton */
        <div className="grid grid-cols-7 gap-2">
          {Array(7).fill(0).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-10 rounded-xl bg-muted animate-pulse" />
              <div className="h-20 rounded-xl bg-muted/50 animate-pulse" />
            </div>
          ))}
        </div>
      ) : totalSessions === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3 border-2 border-dashed border-border rounded-2xl">
          <div className="p-3 rounded-full bg-muted">
            <BookOpen className="w-6 h-6 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-foreground">No sessions this week</p>
            <p className="text-xs text-muted-foreground mt-1">
              Enjoy your free week — check back later for new sessions.
            </p>
          </div>
        </div>
      ) : (
        /* 7-Day Grid */
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {schedule.map((day) => (
            <div key={day.date.toISOString()} className="flex flex-col gap-2">
              {/* Day Header */}
              <div
                className={cn(
                  "flex flex-col items-center justify-center rounded-xl py-2 px-1 text-center transition-colors",
                  day.isToday
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "bg-muted/50 text-muted-foreground"
                )}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  {day.shortLabel}
                </span>
                <span className={cn("text-lg font-bold leading-tight", day.isToday ? "" : "text-foreground")}>
                  {day.date.getDate()}
                </span>
                {day.sessions.length > 0 && (
                  <span
                    className={cn(
                      "text-[10px] font-medium mt-0.5 px-1.5 rounded-full",
                      day.isToday
                        ? "bg-white/20 text-white"
                        : "bg-primary/10 text-primary"
                    )}
                  >
                    {day.sessions.length}
                  </span>
                )}
              </div>

              {/* Sessions */}
              <div className="flex flex-col gap-2">
                {day.sessions.length > 0 ? (
                  day.sessions.map((s) => (
                    <SessionChip key={s.id} session={s} />
                  ))
                ) : (
                  <div className="flex items-center justify-center h-14 rounded-xl border border-dashed border-border text-muted-foreground/40">
                    <span className="text-[11px]">Free</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
