"use client";

import { CoursePlayer } from "@/components/learning/player/course-player";

/** Thin entry point kept at its historical path; the player lives in components/learning/player. */
export default function CourseContentClient({ courseId, lessonId }: { courseId: number; lessonId?: number }) {
  return <CoursePlayer courseId={courseId} initialLessonId={lessonId} />;
}
