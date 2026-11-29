import { Suspense } from "react";

import { ExamEditorPage } from "@/components/exams/exam-editor-page";

export default async function ExamEditorRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <ExamEditorPage examId={Number(id)} />
    </Suspense>
  );
}
