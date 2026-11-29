import { notFound } from "next/navigation";

import { StudentAssignmentDetail } from "@/components/student/course-content/student-assignment-detail";

export default async function AssignmentPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) notFound();
    return <StudentAssignmentDetail assignmentId={n} />;
}
