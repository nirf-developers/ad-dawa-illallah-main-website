import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export type LegacyCourse = {
  id: number;
  title: string;
  description?: string | null;
  thumbnail_url?: string | null;
  category?: string | null;
  level?: string | null;
  duration?: string | null;
  syllabus?: string | null;
};

/**
 * Fallback for website courses (PublicCourse) that have not been given a
 * priced catalog listing yet: shows what we know and points to account creation.
 */
export async function LegacyCourseView({ course }: { course: LegacyCourse }) {
  const t = await getTranslations("catalog.detail");
  const lines = (course.syllabus ?? "").split("\n").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="min-h-screen bg-background pb-20 text-foreground">
      <section className="border-b border-border bg-muted/60">
        <div className="mx-auto max-w-4xl px-4 pb-14 pt-32 md:px-6 md:pt-40">
          <nav aria-label={t("breadcrumb")} className="mb-6 flex items-center gap-1 text-sm text-muted-foreground">
            <Link href="/course" className="transition-colors hover:text-foreground">{t("courses")}</Link>
            <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
            <span className="truncate font-medium text-foreground">{course.title}</span>
          </nav>
          {course.category ? (
            <span className="mb-4 inline-flex rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-tertiary dark:text-primary">
              {course.category}
            </span>
          ) : null}
          <h1 className="font-display text-[clamp(1.85rem,4vw,3rem)] leading-tight">{course.title}</h1>
          {course.description ? (
            <p className="mt-5 max-w-[65ch] text-base leading-relaxed text-muted-foreground md:text-lg">{course.description}</p>
          ) : null}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild size="lg" className="rounded-full">
              <Link href="/create-account">{t("legacy_register")}</Link>
            </Button>
            {course.duration ? <span className="text-sm text-muted-foreground">{t("duration")}: {course.duration}</span> : null}
          </div>
        </div>
      </section>
      {lines.length > 0 ? (
        <main className="mx-auto max-w-4xl px-4 py-12 md:px-6">
          <h2 className="mb-5 font-display text-2xl md:text-3xl">{t("syllabus")}</h2>
          <div className="space-y-3 leading-relaxed text-muted-foreground">
            {lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </main>
      ) : null}
    </div>
  );
}
