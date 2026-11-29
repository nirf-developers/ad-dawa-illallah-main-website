import { BookOpen } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";
import CourseContentClient from "@/components/course-content/course-content-client";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; lesson?: string }>;
}) {
  const { courseId, lesson } = (await searchParams) || {};
  const id = Number(courseId);

  if (!courseId || !Number.isInteger(id) || id <= 0) {
    const t = await getTranslations("learning.player");
    return (
      <StateView
        icon={BookOpen}
        title={t("no_course_title")}
        description={t("no_course_body")}
        actions={
          <Button asChild>
            <Link href="/dashboard">{t("back_home")}</Link>
          </Button>
        }
      />
    );
  }

  const lessonId = Number(lesson);
  return (
    <div className="h-[calc(100vh-4.25rem)] overflow-hidden">
      <CourseContentClient courseId={id} lessonId={Number.isInteger(lessonId) && lessonId > 0 ? lessonId : undefined} />
    </div>
  );
}
