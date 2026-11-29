import { SpeedGrader } from "@/components/exams/speed-grader";

export default async function SpeedGraderRoute({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const { id, attemptId } = await params;
  return <SpeedGrader examId={Number(id)} attemptId={Number(attemptId)} />;
}
