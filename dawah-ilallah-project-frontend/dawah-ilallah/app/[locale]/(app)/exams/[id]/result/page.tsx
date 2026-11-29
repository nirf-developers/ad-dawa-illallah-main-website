import { ExamResult } from "@/components/exams/exam-result";

export default async function ExamResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExamResult examId={Number(id)} />;
}
