import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Forbidden } from "@/components/auth/forbidden";
import { PermissionGuard } from "@/components/auth/permission-guard";
import AssignmentGradingView from "@/components/gradebook/assignment-grading";

export default async function AssignmentGradingPage({ params }: { params: Promise<{ assignmentId: string }> }) {
    const { assignmentId } = await params;
    const n = Number(assignmentId);
    if (!Number.isInteger(n) || n <= 0) notFound();
    return (
        <PermissionGuard permission="COURSES_VIEW" fallback={<Forbidden />}>
            <Suspense fallback={null}>
                <AssignmentGradingView assignmentId={n} />
            </Suspense>
        </PermissionGuard>
    );
}
