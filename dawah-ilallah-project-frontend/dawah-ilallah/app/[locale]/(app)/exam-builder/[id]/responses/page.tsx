import { ExamResponsesPage } from "@/components/exams/responses-page";

export default async function ExamResponsesRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExamResponsesPage examId={Number(id)} />;
}
