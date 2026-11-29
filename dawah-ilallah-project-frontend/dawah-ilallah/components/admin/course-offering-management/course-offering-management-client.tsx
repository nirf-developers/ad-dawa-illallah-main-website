"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BookCopy, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import type { CourseOffering, CourseOfferingStatus } from "@/lib/api/course-offerings";
import { useCourseOfferings, useDeleteOffering, usePatchOffering, useTermOptions } from "@/lib/queries/academics";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPage, FilterToolbar, PaginationBar, SearchInput, TableSkeleton } from "@/components/academics-admin/list-parts";
import { apiErrorMessage } from "@/components/academics-admin/utils";
import { CourseOfferingTable } from "./course-offering-table";
import { CourseOfferingFormDialog } from "./course-offering-form-dialog";

const PAGE_SIZE = 12;

export function CourseOfferingManagementClient() {
  const t = useTranslations("academicsAdmin.offerings");
  const tc = useTranslations("academicsAdmin.common");
  const ts = useTranslations("academicsAdmin.offeringStatus");
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CourseOffering | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const terms = useTermOptions();
  const { data, isPending, isError, refetch, isFetching } = useCourseOfferings({
    page,
    page_size: PAGE_SIZE,
    search: search || undefined,
    ordering: "-start_date",
    academic_term: term !== "all" ? Number(term) : undefined,
    status: status !== "all" ? status : undefined,
  });
  const patch = usePatchOffering();
  const remove = useDeleteOffering();
  const offerings = data?.results ?? [];
  const filtered = !!search || term !== "all" || status !== "all";

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleStatus = async (o: CourseOffering, to: CourseOfferingStatus) => {
    const name = `${o.course_name ?? ""} ${o.section_code}`.trim();
    if (to === "cancelled" || to === "completed") {
      const ok = await confirm({
        title: t(`confirm_${to}_title`, { name }),
        description: t(`confirm_${to}_body`),
        destructive: to === "cancelled",
      });
      if (!ok) return;
    }
    try {
      await patch.mutateAsync({ id: o.id, patch: { status: to } });
      toast.success(t("toast_status", { name, status: ts(to) }));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_save")));
    }
  };

  const handleDelete = async (o: CourseOffering) => {
    const name = `${o.course_name ?? ""} ${o.section_code}`.trim();
    const ok = await confirm({
      title: t("delete_title", { name }),
      description: (o.current_enrollment ?? 0) > 0 ? t("delete_body_enrolled", { n: o.current_enrollment ?? 0 }) : t("delete_body"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(o.id);
      toast.success(t("toast_deleted"));
      if (offerings.length === 1 && page > 1) setPage(page - 1);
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
          setTerm("all");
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
          value={term}
          onValueChange={(v) => {
            setTerm(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label={t("col_term")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_terms")}</SelectItem>
            {terms.data?.map((x) => (
              <SelectItem key={x.id} value={String(x.id)}>
                {x.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label={tc("status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_statuses")}</SelectItem>
            {(["draft", "running", "completed", "cancelled"] as const).map((s) => (
              <SelectItem key={s} value={s}>
                {ts(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterToolbar>

      {isPending ? (
        <TableSkeleton cols={5} />
      ) : isError ? (
        <StateView
          icon={BookCopy}
          tone="danger"
          title={t("error_load")}
          description={tc("error_hint")}
          actions={
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw aria-hidden /> {tc("retry")}
            </Button>
          }
        />
      ) : offerings.length === 0 ? (
        <StateView
          icon={BookCopy}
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
          <CourseOfferingTable
            offerings={offerings}
            onEdit={(o) => {
              setEditing(o);
              setFormOpen(true);
            }}
            onDelete={handleDelete}
            onStatus={handleStatus}
          />
        </div>
      )}

      <PaginationBar page={page} pageSize={PAGE_SIZE} total={data?.count ?? 0} onPage={setPage} />

      <CourseOfferingFormDialog open={formOpen} onOpenChange={setFormOpen} offering={editing} />
    </AdminPage>
  );
}
