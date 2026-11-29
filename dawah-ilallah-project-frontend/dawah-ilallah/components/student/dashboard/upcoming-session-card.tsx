"use client";

import React, { useEffect, useState } from "react";
import { getMyCourses } from "@/lib/api/enrollments";
import { listClassSessions, ClassSession } from "@/lib/api/scheduling";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  Calendar,
  Clock,
  MapPin,
  ArrowRight,
  Loader2,
  Video,
  BookOpen,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

type SessionWithCourse = ClassSession & {
  courseName?: string;
  courseId?: number;
};

const CLASS_TYPE_LABELS: Record<string, string> = {
  lecture: "Lecture",
  exam: "Exam",
  workshop: "Workshop",
  other: "Other",
};

const CLASS_TYPE_COLORS: Record<string, string> = {
  lecture: "bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-900",
  exam: "bg-red-500/10 text-red-600 border-red-200 dark:border-red-900",
  workshop: "bg-violet-500/10 text-violet-600 border-violet-200 dark:border-violet-900",
  other: "bg-muted text-muted-foreground border-border",
};

function getRelativeLabel(dateStr: string): { label: string; urgent: boolean } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sessionDate = new Date(dateStr);
  sessionDate.setHours(0, 0, 0, 0);
  const diffMs = sessionDate.getTime() - today.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return { label: "Today", urgent: true };
  if (diffDays === 1) return { label: "Tomorrow", urgent: true };
  if (diffDays <= 7) return { label: `In ${diffDays} days`, urgent: false };

  const formatted = sessionDate.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  return { label: formatted, urgent: false };
}

function formatTime(timeStr: string) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

export default function UpcomingSessionCard() {
  const [session, setSession] = useState<SessionWithCourse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      try {
        const today = new Date();
        const todayStr = today.toISOString().split("T")[0];

        // Get enrolled courses
        const enrollData = await getMyCourses("active");
        const enrollments = enrollData?.results ?? [];
        if (enrollments.length === 0) { setSession(null); return; }

        // Fetch upcoming sessions across all enrolled offerings
        const offeringIds = enrollments.map((e) => e.course_offering.id);
        let earliest: SessionWithCourse | null = null;

        await Promise.all(
          offeringIds.map(async (offeringId, idx) => {
            try {
              const data = await listClassSessions({
                course_offering: offeringId,
                session_date_after: todayStr,
                status: "scheduled",
                ordering: "session_date,start_time",
                page_size: 1,
              });
              const first = data?.results?.[0];
              if (!first) return;
              const enriched: SessionWithCourse = {
                ...first,
                courseName: enrollments[idx]?.course_offering?.course?.title,
                courseId: enrollments[idx]?.course_offering?.course?.id,
              };
              if (!earliest || first.session_date < earliest.session_date) {
                earliest = enriched;
              }
            } catch {
              /* skip offering on error */
            }
          })
        );

        if (!cancelled) setSession(earliest);
      } catch {
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-3 animate-pulse">
        <div className="w-10 h-10 rounded-xl bg-muted shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-4 bg-muted rounded w-1/3" />
          <div className="h-3 bg-muted rounded w-1/2" />
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-5 flex items-center gap-4">
        <div className="p-2.5 rounded-xl bg-muted">
          <Calendar className="w-5 h-5 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">No upcoming sessions</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            You have no scheduled sessions at this time.
          </p>
        </div>
      </div>
    );
  }

  const { label, urgent } = getRelativeLabel(session.session_date);
  const typeColor = CLASS_TYPE_COLORS[session.class_type] ?? CLASS_TYPE_COLORS.other;
  const typeLabel = CLASS_TYPE_LABELS[session.class_type] ?? session.class_type;

  return (
    <div
      className={cn(
        "relative rounded-2xl border overflow-hidden transition-all duration-300",
        urgent
          ? "border-primary/40 bg-gradient-to-br from-primary/10 via-primary/5 to-card shadow-lg shadow-primary/10"
          : "border-border bg-card hover:shadow-md"
      )}
    >
      {/* Accent bar */}
      <div className={cn("h-1 w-full", urgent ? "bg-primary" : "bg-muted")} />

      <div className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Icon + Label */}
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div
              className={cn(
                "p-3 rounded-2xl shrink-0",
                urgent ? "bg-primary/15" : "bg-muted"
              )}
            >
              {session.class_type === "exam" ? (
                <BookOpen className={cn("w-6 h-6", urgent ? "text-primary" : "text-muted-foreground")} />
              ) : (
                <Video className={cn("w-6 h-6", urgent ? "text-primary" : "text-muted-foreground")} />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {urgent && (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    <Zap size={10} />
                    {label}
                  </span>
                )}
                <Badge variant="outline" className={cn("text-[11px] px-2 py-0 border", typeColor)}>
                  {typeLabel}
                </Badge>
              </div>

              <h3 className="font-bold text-base leading-tight truncate">
                {session.topic || "Class Session"}
              </h3>
              {session.courseName && (
                <p className="text-xs text-muted-foreground mt-0.5 truncate">
                  {session.courseName}
                </p>
              )}
            </div>
          </div>

          {/* Meta */}
          <div className="flex flex-col gap-1.5 text-sm shrink-0 sm:text-right">
            <div className="flex items-center gap-1.5 text-muted-foreground sm:justify-end">
              <Calendar size={13} />
              <span className="text-xs">
                {!urgent
                  ? new Date(session.session_date).toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "short",
                      day: "numeric",
                    })
                  : label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground sm:justify-end">
              <Clock size={13} />
              <span className="text-xs font-medium">
                {formatTime(session.start_time)} – {formatTime(session.end_time)}
              </span>
            </div>
            {session.location && (
              <div className="flex items-center gap-1.5 text-muted-foreground sm:justify-end">
                <MapPin size={13} />
                <span className="text-xs">{session.location}</span>
              </div>
            )}
          </div>

          {/* CTA */}
          {session.courseId && (
            <Link href={`/course-content?courseId=${session.courseId}`}>
              <Button size="sm" className="gap-1.5 shrink-0 w-full sm:w-auto">
                Start Learning
                <ArrowRight size={14} />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
