"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { BookOpen, Clock, BarChart3, ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Reveal, Stagger, StaggerItem } from "./motion";
import { API_BASE_URL } from "@/lib/config";

interface PublicCourse {
  id: number;
  title: string;
  description: string;
  thumbnail_url: string;
  category: string;
  level: string;
  duration: string;
}

const LEVEL_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all: "All Levels",
};

const CourseCard = ({ course }: { course: PublicCourse }) => {
  return (
    <Link
      href={`/course/${course.id}`}
      className="group bg-card border border-border rounded-2xl overflow-hidden transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)] hover:-translate-y-1 flex flex-col h-full"
    >
      <div className="relative h-44 md:h-48 overflow-hidden bg-muted">
        {course.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={course.thumbnail_url}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700 ease-out"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="h-12 w-12 text-muted-foreground/30" />
          </div>
        )}
        {course.category && (
          <span className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 bg-black/55 text-white rounded-full backdrop-blur-sm">
            {course.category}
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          {course.level && course.level !== "all" && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-tertiary dark:text-primary bg-primary/10 px-2.5 py-1 rounded-full">
              <BarChart3 className="h-3 w-3" aria-hidden />
              {LEVEL_LABELS[course.level] ?? course.level}
            </span>
          )}
          {course.duration && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden />
              {course.duration}
            </span>
          )}
        </div>

        <h3 className="font-display text-lg md:text-xl text-foreground mb-2 line-clamp-2 transition-colors duration-200 group-hover:text-tertiary dark:group-hover:text-primary">
          {course.title}
        </h3>
        {course.description && (
          <p className="text-muted-foreground text-sm line-clamp-3 leading-relaxed flex-1">
            {course.description}
          </p>
        )}
      </div>
    </Link>
  );
};

export default function CoursesSection() {
  const t = useTranslations("courses");
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/public-courses/?is_published=true`
        );
        if (res.ok) {
          const data = await res.json();
          const list: PublicCourse[] = Array.isArray(data)
            ? data
            : data.results || [];
          if (list.length > 0) {
            setCourses(list);
            return;
          }
        } else {
          console.error(`[courses] Failed to fetch from ${API_BASE_URL}: HTTP ${res.status}`);
        }
      } catch (error) {
        console.error(`[courses] Failed to reach backend at ${API_BASE_URL} (check NEXT_PUBLIC_API_URL):`, error);
      }

      // No fallback data; rely strictly on backend API
      setLoading(false);
    };

    fetchCourses().finally(() => setLoading(false));
  }, [t]);

  return (
    <section className="max-w-7xl mx-auto px-4 md:px-6 py-16 md:py-24">
      <Reveal className="mb-10 md:mb-14 flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary">
          {t("title")}
        </h2>
        <Link
          href="/course"
          className="group hidden md:inline-flex items-center gap-2 text-sm font-semibold text-tertiary dark:text-primary"
        >
          {t("explore_all")}
          <ArrowRight
            className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
            aria-hidden
          />
        </Link>
      </Reveal>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-2xl overflow-hidden animate-pulse"
            >
              <div className="h-44 md:h-48 bg-muted" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          {t("no_courses") || "No courses available yet."}
        </div>
      ) : (
        <Stagger className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-6">
          {courses.map((course) => (
            <StaggerItem key={course.id} className="h-full">
              <CourseCard course={course} />
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <div className="mt-10 text-center md:hidden">
        <Button asChild variant="outline" className="rounded-full px-6">
          <Link href="/course">{t("explore_all")}</Link>
        </Button>
      </div>
    </section>
  );
}
