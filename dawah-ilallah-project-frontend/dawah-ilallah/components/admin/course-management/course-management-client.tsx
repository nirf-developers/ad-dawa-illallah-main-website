"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import type { Course } from "@/lib/api/courses";
import { useCourses, useDeleteCourse } from "@/lib/queries/academics";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPage, FilterToolbar, PaginationBar, SearchInput, TableSkeleton } from "@/components/academics-admin/list-parts";
import { apiErrorMessage } from "@/components/academics-admin/utils";
import { CourseTable } from "./course-table";
import { CourseFormDialog } from "./course-form-dialog";

const PAGE_SIZE = 15;

export function CourseManagementClient() {
  const t = useTranslations("academicsAdmin.courses");
  const tc = useTranslations("academicsAdmin.common");
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Course | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const { data, isPending, isError, refetch, isFetching } = useCourses({
    page,
    page_size: PAGE_SIZE,
    search: search || undefined,
    ordering: "title",
    level: level !== "all" ? level : undefined,
    is_active: status !== "all" ? status === "active" : undefined,
  });
  const remove = useDeleteCourse();
  const courses = data?.results ?? [];
  const filtered = !!search || level !== "all" || status !== "all";

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleDelete = async (course: Course) => {
    const ok = await confirm({
      title: t("delete_title", { name: course.title }),
      description: t("delete_body"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(course.id);
      toast.success(t("toast_deleted"));
      if (courses.length === 1 && page > 1) setPage(page - 1);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_delete")));
    }
  };

  return (
    <AdminPage>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <PermissionGuard permission="COURSES_MANAGE">
            <Button onClick={openCreate}>
              <Plus aria-hidden /> {t("add")}
            </Button>
          </PermissionGuard>
        }
      />

      <FilterToolbar
        canClear={filtered}
        onClear={() => {
          setSearch("");
          setLevel("all");
          setStatus("all");
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          label={t("search_label")}
          placeholder={t("search_placeholder")}
        />
        <Select
          value={level}
          onValueChange={(v) => {
            setLevel(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label={t("col_level")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_levels")}</SelectItem>
            <SelectItem value="Beginner">{t("level_beginner")}</SelectItem>
            <SelectItem value="Intermediate">{t("level_intermediate")}</SelectItem>
            <SelectItem value="Advanced">{t("level_advanced")}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label={t("col_status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_statuses")}</SelectItem>
            <SelectItem value="active">{t("active")}</SelectItem>
            <SelectItem value="inactive">{t("inactive")}</SelectItem>
          </SelectContent>
        </Select>
      </FilterToolbar>

      {isPending ? (
        <TableSkeleton cols={5} />
      ) : isError ? (
        <StateView
          icon={BookOpen}
          tone="danger"
          title={t("error_load")}
          description={tc("error_hint")}
          actions={
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw aria-hidden /> {tc("retry")}
            </Button>
          }
        />
      ) : courses.length === 0 ? (
        <StateView
          icon={BookOpen}
          title={filtered ? t("empty_search_title") : t("empty_title")}
          description={filtered ? tc("empty_search_hint") : t("empty_body")}
          actions={
            !filtered ? (
              <PermissionGuard permission="COURSES_MANAGE">
                <Button onClick={openCreate}>
                  <Plus aria-hidden /> {t("add")}
                </Button>
              </PermissionGuard>
            ) : undefined
          }
        />
      ) : (
        <div className={isFetching ? "opacity-70 transition-opacity" : undefined}>
          <CourseTable
            courses={courses}
            onEdit={(c) => {
              setEditing(c);
              setFormOpen(true);
            }}
            onDelete={handleDelete}
          />
        </div>
      )}

      <PaginationBar page={page} pageSize={PAGE_SIZE} total={data?.count ?? 0} onPage={setPage} />

      <CourseFormDialog open={formOpen} onOpenChange={setFormOpen} course={editing} />
    </AdminPage>
  );
}
