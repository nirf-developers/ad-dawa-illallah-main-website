import { ExamShareRedirect } from "@/components/exams/exam-share-redirect";

export default async function ExamSharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ExamShareRedirect token={token} />;
}
