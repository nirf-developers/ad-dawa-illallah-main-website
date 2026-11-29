import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { AuditLogView } from "@/components/analytics/audit-log-view";

export default function AuditLogPage() {
  return (
    <PermissionGuard permission="SYSTEM_VIEW_AUDIT_LOGS" fallback={<Forbidden />}>
      <AuditLogView />
    </PermissionGuard>
  );
}
