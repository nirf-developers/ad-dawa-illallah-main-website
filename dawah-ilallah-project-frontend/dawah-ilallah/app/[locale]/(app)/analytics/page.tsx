import { PermissionGuard } from "@/components/auth/permission-guard";
import { Forbidden } from "@/components/auth/forbidden";
import { AnalyticsDashboard } from "@/components/analytics/analytics-dashboard";

export default function AnalyticsPage() {
  return (
    <PermissionGuard permission="ANALYTICS_VIEW" fallback={<Forbidden />}>
      <AnalyticsDashboard />
    </PermissionGuard>
  );
}
