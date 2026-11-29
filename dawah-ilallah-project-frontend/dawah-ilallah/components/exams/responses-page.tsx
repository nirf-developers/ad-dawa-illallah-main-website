"use client";

import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { PageHeader } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useExam } from "@/lib/queries/exams";
import { ResponsesPanel } from "./responses-panel";
import { ExamStatusPill } from "./shared";
import { LoadError, PageSkeleton, useExamPermissions } from "./staff-shared";

export function ExamResponsesPage({ examId }: { examId: number }) {
  const t = useTranslations("exams");
  const { canGrade, loading } = useExamPermissions();
  const { data: exam, isLoading, isError, refetch } = useExam(examId);

  if (loading || isLoading) return <PageSkeleton />;
  if (!canGrade) return <Forbidden />;
  if (isError || !exam) return <LoadError onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href={`/exam-builder/${exam.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> {exam.title}
        </Link>
        <PageHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              {t("responses.title")} <ExamStatusPill status={exam.status} />
            </span>
          }
          description={exam.offering_label || exam.course_title}
        />
      </div>
      <ResponsesPanel exam={exam} />
    </div>
  );
}
