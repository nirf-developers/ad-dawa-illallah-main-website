import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { EnrollmentRequestsView } from "@/components/catalog/enrollment-requests-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog.requests");
  return { title: t("title") };
}

export default function EnrollmentRequestsPage() {
  return (
    <PermissionGuard permission="ENROLLMENT_REVIEW" fallback={<Forbidden />}>
      <EnrollmentRequestsView />
    </PermissionGuard>
  );
}
