"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, MoreHorizontal, Pencil, Play, Settings, Trash2, XCircle } from "lucide-react";

import type { CourseOffering, CourseOfferingStatus } from "@/lib/api/course-offerings";
import { Link } from "@/i18n/navigation";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CapacityMeter, Panel } from "@/components/academics-admin/list-parts";
import { OfferingStatusBadge } from "@/components/academics-admin/status-badge";
import { UserAvatar } from "@/components/academics-admin/user-search-list";
import { useAcademicFormat } from "@/components/academics-admin/utils";

/** The next steps allowed from each status (draft -> running -> completed). */
export const statusActions: Record<CourseOfferingStatus, { to: CourseOfferingStatus; key: string }[]> = {
  draft: [
    { to: "running", key: "start" },
    { to: "cancelled", key: "cancel" },
  ],
  running: [
    { to: "completed", key: "complete" },
    { to: "cancelled", key: "cancel" },
  ],
  completed: [{ to: "running", key: "reopen" }],
  cancelled: [{ to: "draft", key: "restore" }],
};

export const statusActionIcon: Record<string, React.ReactNode> = {
  start: <Play aria-hidden />,
  complete: <CheckCircle2 aria-hidden />,
  cancel: <XCircle aria-hidden />,
  reopen: <Play aria-hidden />,
  restore: <Pencil aria-hidden />,
};

export function CourseOfferingTable({
  offerings,
  onEdit,
  onDelete,
  onStatus,
}: {
  offerings: CourseOffering[];
  onEdit: (o: CourseOffering) => void;
  onDelete: (o: CourseOffering) => void;
  onStatus: (o: CourseOffering, to: CourseOfferingStatus) => void;
}) {
  const t = useTranslations("academicsAdmin.offerings");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();

  return (
    <Panel className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("col_offering")}</TableHead>
            <TableHead className="hidden md:table-cell">{t("col_term")}</TableHead>
            <TableHead className="hidden lg:table-cell">{t("col_dates")}</TableHead>
            <TableHead className="hidden xl:table-cell">{t("instructors")}</TableHead>
            <TableHead className="hidden sm:table-cell">{t("col_seats")}</TableHead>
            <TableHead>{tc("status")}</TableHead>
            <TableHead className="w-12 text-right">
              <span className="sr-only">{tc("actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {offerings.map((o) => {
            const name = o.course_name || o.course_details?.title || "—";
            const term = o.academic_term_name || o.term_details?.name || "—";
            return (
              <TableRow key={o.id}>
                <TableCell>
                  <Link href={`/course-offerings/${o.id}`} className="font-medium hover:underline">
                    {name}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {t("section_label", { code: o.section_code })} · {t(`mode_${o.mode}`)}
                    {o.is_instructor ? ` · ${t("you_teach")}` : ""}
                  </div>
                  <div className="text-xs text-muted-foreground md:hidden">{term}</div>
                </TableCell>
                <TableCell className="hidden md:table-cell">{term}</TableCell>
                <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{f.range(o.start_date, o.end_date)}</TableCell>
                <TableCell className="hidden xl:table-cell">
                  <div className="flex -space-x-2">
                    {(o.instructors ?? []).slice(0, 4).map((i) => {
                      const n = i.name || i.user_details?.full_name || `#${i.user}`;
                      return <UserAvatar key={i.id ?? i.user} name={n} photo={i.profile_picture || i.user_details?.profile_photo} className="size-7 border-2 border-background" />;
                    })}
                    {(o.instructors?.length ?? 0) > 4 ? (
                      <span className="tabular flex size-7 items-center justify-center rounded-full border-2 border-background bg-muted text-xs">+{o.instructors.length - 4}</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="hidden w-36 sm:table-cell">
                  <CapacityMeter used={o.current_enrollment ?? 0} max={o.max_students} />
                </TableCell>
                <TableCell>
                  <OfferingStatusBadge status={o.status} />
                </TableCell>
                <TableCell className="text-right">
                  <PermissionGuard permission="COURSES_MANAGE">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={tc("actions_for", { name: `${name} ${o.section_code}` })}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/course-offerings/${o.id}`}>
                            <Settings aria-hidden /> {t("manage")}
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onEdit(o)}>
                          <Pencil aria-hidden /> {tc("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {statusActions[o.status].map((a) => (
                          <DropdownMenuItem key={a.to} onSelect={() => onStatus(o, a.to)}>
                            {statusActionIcon[a.key]} {t(`action_${a.key}`)}
                          </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(o)}>
                          <Trash2 aria-hidden /> {tc("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </PermissionGuard>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Panel>
  );
}
