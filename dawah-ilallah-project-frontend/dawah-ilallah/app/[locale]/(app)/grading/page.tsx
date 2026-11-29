import { Suspense } from "react";

import { GradingQueueView } from "@/components/portal/grading-queue";

export default function GradingPage() {
  return (
    <Suspense fallback={null}>
      <GradingQueueView />
    </Suspense>
  );
}
