import { ExamTaker } from "@/components/exams/exam-taker";

export default async function ExamTakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExamTaker examId={Number(id)} />;
}
