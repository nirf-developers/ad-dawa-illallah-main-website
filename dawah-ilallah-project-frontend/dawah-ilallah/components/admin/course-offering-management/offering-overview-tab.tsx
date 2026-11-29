"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarClock, ClipboardCheck, Pencil } from "lucide-react";
import { toast } from "sonner";

import type { CourseOffering, CourseOfferingStatus } from "@/lib/api/course-offerings";
import { usePatchOffering } from "@/lib/queries/academics";
import { Link } from "@/i18n/navigation";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { CapacityMeter, Panel } from "@/components/academics-admin/list-parts";
import { OfferingStatusBadge } from "@/components/academics-admin/status-badge";
import { UserAvatar } from "@/components/academics-admin/user-search-list";
import { apiErrorMessage, useAcademicFormat } from "@/components/academics-admin/utils";
import { CourseOfferingFormDialog } from "./course-offering-form-dialog";
import { statusActionIcon, statusActions } from "./course-offering-table";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export function OfferingOverviewTab({ offering }: { offering: CourseOffering }) {
  const t = useTranslations("academicsAdmin.offerings");
  const ts = useTranslations("academicsAdmin.offeringStatus");
  const f = useAcademicFormat();
  const confirm = useConfirm();
  const patch = usePatchOffering();
  const [editOpen, setEditOpen] = useState(false);

  const changeStatus = async (to: CourseOfferingStatus) => {
    const name = `${offering.course_name ?? ""} ${offering.section_code}`.trim();
    if (to === "cancelled" || to === "completed") {
      const ok = await confirm({ title: t(`confirm_${to}_title`, { name }), description: t(`confirm_${to}_body`), destructive: to === "cancelled" });
      if (!ok) return;
    }
    try {
      await patch.mutateAsync({ id: offering.id, patch: { status: to } });
      toast.success(t("toast_status", { name, status: ts(to) }));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_save")));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Panel className="p-5 lg:col-span-2">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">{t("details")}</h2>
          <PermissionGuard permission="COURSES_MANAGE">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden /> {t("edit_details")}
            </Button>
          </PermissionGuard>
        </div>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Detail label={t("field_course")}>{offering.course_name || offering.course_details?.title || "—"}</Detail>
          <Detail label={t("field_term")}>{offering.academic_term_name || offering.term_details?.name || "—"}</Detail>
          <Detail label={t("field_section")}>
            <span className="font-mono">{offering.section_code}</span>
          </Detail>
          <Detail label={t("field_mode")}>{t(`mode_${offering.mode}`)}</Detail>
          <Detail label={t("col_dates")}>{f.range(offering.start_date, offering.end_date)}</Detail>
          <Detail label={t("field_capacity")}>
            <CapacityMeter used={offering.current_enrollment ?? 0} max={offering.max_students} />
          </Detail>
        </dl>

        <h3 className="mt-6 mb-3 text-sm font-semibold">{t("instructors")}</h3>
        {offering.instructors?.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {offering.instructors.map((i) => {
              const name = i.name || i.user_details?.full_name || `#${i.user}`;
              return (
                <li key={i.id ?? i.user} className="flex items-center gap-3 rounded-md border px-3 py-2">
                  <UserAvatar name={name} photo={i.profile_picture || i.user_details?.profile_photo} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{name}</span>
                    <span className="block text-xs text-muted-foreground">{t(`role_${i.role}`)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{t("no_instructors")}</p>
        )}
      </Panel>

      <div className="space-y-6">
        <Panel className="space-y-3 p-5">
          <h2 className="text-base font-semibold">{t("status_workflow")}</h2>
          <div className="flex items-center gap-2">
            <OfferingStatusBadge status={offering.status} />
            <span className="text-xs text-muted-foreground">{t(`status_hint_${offering.status}`)}</span>
          </div>
          <PermissionGuard permission="COURSES_MANAGE">
            <div className="flex flex-wrap gap-2">
              {statusActions[offering.status].map((a) => (
                <Button
                  key={a.to}
                  size="sm"
                  variant={a.key === "cancel" ? "outline" : "default"}
                  disabled={patch.isPending}
                  onClick={() => changeStatus(a.to)}
                >
                  {statusActionIcon[a.key]} {t(`action_${a.key}`)}
                </Button>
              ))}
            </div>
          </PermissionGuard>
        </Panel>

        <Panel className="space-y-2 p-5">
          <h2 className="text-base font-semibold">{t("shortcuts")}</h2>
          <Button variant="ghost" className="w-full justify-start" asChild>
            <Link href={`/attendance?offering=${offering.id}`}>
              <ClipboardCheck aria-hidden /> {t("go_attendance")}
            </Link>
          </Button>
          <Button variant="ghost" className="w-full justify-start" asChild>
            <Link href={`/routine-planner?offering=${offering.id}`}>
              <CalendarClock aria-hidden /> {t("go_routine")}
            </Link>
          </Button>
        </Panel>
      </div>

      <CourseOfferingFormDialog open={editOpen} onOpenChange={setEditOpen} offering={offering} />
    </div>
  );
}
