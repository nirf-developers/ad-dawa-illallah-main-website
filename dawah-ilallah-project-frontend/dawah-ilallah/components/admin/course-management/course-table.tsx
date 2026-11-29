"use client";

import { useTranslations } from "next-intl";
import { Globe, LayoutList, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import type { Course } from "@/lib/api/courses";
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
import { Panel } from "@/components/academics-admin/list-parts";
import { StatusBadge } from "@/components/academics-admin/status-badge";
import { useAcademicFormat } from "@/components/academics-admin/utils";

export function levelKey(level?: string) {
  const l = (level ?? "").toLowerCase();
  return l === "beginner" || l === "intermediate" || l === "advanced" ? l : "other";
}

export function CourseTable({
  courses,
  onEdit,
  onDelete,
}: {
  courses: Course[];
  onEdit: (course: Course) => void;
  onDelete: (course: Course) => void;
}) {
  const t = useTranslations("academicsAdmin.courses");
  const tc = useTranslations("academicsAdmin.common");
  const f = useAcademicFormat();

  return (
    <Panel className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-28">{t("col_code")}</TableHead>
            <TableHead>{t("col_title")}</TableHead>
            <TableHead className="hidden md:table-cell">{t("col_category")}</TableHead>
            <TableHead className="hidden sm:table-cell">{t("col_level")}</TableHead>
            <TableHead className="hidden text-right lg:table-cell">{t("col_credits")}</TableHead>
            <TableHead>{t("col_status")}</TableHead>
            <TableHead className="w-12 text-right">
              <span className="sr-only">{tc("actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courses.map((course) => (
            <TableRow key={course.id}>
              <TableCell className="font-mono text-xs font-medium">{course.code}</TableCell>
              <TableCell>
                <div className="font-medium">{course.title}</div>
                <div className="text-xs text-muted-foreground sm:hidden">{t(`level_${levelKey(course.level)}`)}</div>
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{course.category || "—"}</TableCell>
              <TableCell className="hidden sm:table-cell">{t(`level_${levelKey(course.level)}`)}</TableCell>
              <TableCell className="tabular hidden text-right lg:table-cell">{f.number(Number(course.credit_hours))}</TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  <StatusBadge tone={course.is_active ? "success" : "neutral"}>
                    {course.is_active ? t("active") : t("inactive")}
                  </StatusBadge>
                  {course.is_published ? (
                    <StatusBadge tone="info" dot={false}>
                      <Globe className="size-3" aria-hidden /> {t("published")}
                    </StatusBadge>
                  ) : null}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <PermissionGuard permission="COURSES_MANAGE">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={tc("actions_for", { name: course.title })}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem asChild>
                        <Link href={`/courses/${course.id}/content`}>
                          <LayoutList aria-hidden /> {t("manage_content")}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onEdit(course)}>
                        <Pencil aria-hidden /> {tc("edit")}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => onDelete(course)}>
                        <Trash2 aria-hidden /> {tc("delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </PermissionGuard>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
