"use client";

import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { FundManagementClient } from "@/components/admin/fund-management/fund-management-client";

export default function FundManagementPage() {
  return (
    <PermissionGuard permission="FUND_ACCOUNT_VIEW" fallback={<Forbidden />}>
      <FundManagementClient />
    </PermissionGuard>
  );
}
