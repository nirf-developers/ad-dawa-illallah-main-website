"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarRange, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import type { AcademicTerm } from "@/lib/api/academic-terms";
import { useAcademicTerms, useDeleteTerm, useSetCurrentTerm } from "@/lib/queries/academics";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { AdminPage, FilterToolbar, PaginationBar, SearchInput, TableSkeleton } from "@/components/academics-admin/list-parts";
import { apiErrorMessage } from "@/components/academics-admin/utils";
import { AcademicTermTable } from "./academic-term-table";
import { AcademicTermFormDialog } from "./academic-term-form-dialog";

const PAGE_SIZE = 20;

export function AcademicTermManagementClient() {
  const t = useTranslations("academicsAdmin");
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AcademicTerm | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const params = { page, page_size: PAGE_SIZE, search: search || undefined, ordering: "-start_date" };
  const { data, isPending, isError, refetch, isFetching } = useAcademicTerms(params);
  const setCurrent = useSetCurrentTerm();
  const remove = useDeleteTerm();

  const terms = data?.results ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const handleSetCurrent = async (term: AcademicTerm) => {
    try {
      await setCurrent.mutateAsync(term.id);
      toast.success(t("terms.toast_current", { name: term.name }));
    } catch (err) {
      toast.error(apiErrorMessage(err, t("terms.error_save")));
    }
  };

  const handleDelete = async (term: AcademicTerm) => {
    const ok = await confirm({
      title: t("terms.delete_title", { name: term.name }),
      description: t("terms.delete_body"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(term.id);
      toast.success(t("terms.toast_deleted"));
      if (terms.length === 1 && page > 1) setPage(page - 1);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("terms.error_delete")));
    }
  };

  return (
    <AdminPage>
      <PageHeader
        title={t("terms.title")}
        description={t("terms.description")}
        actions={
          <PermissionGuard permission="ACADEMIC_TERM_MANAGE">
            <Button onClick={openCreate}>
              <Plus aria-hidden /> {t("terms.add")}
            </Button>
          </PermissionGuard>
        }
      />

      <FilterToolbar
        canClear={!!search}
        onClear={() => {
          setSearch("");
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onSearch={(v) => {
            setSearch(v);
            setPage(1);
          }}
          label={t("terms.search_label")}
          placeholder={t("terms.search_placeholder")}
        />
      </FilterToolbar>

      {isPending ? (
        <TableSkeleton cols={4} />
      ) : isError ? (
        <StateView
          icon={CalendarRange}
          tone="danger"
          title={t("terms.error_load")}
          description={t("common.error_hint")}
          actions={
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw aria-hidden /> {t("common.retry")}
            </Button>
          }
        />
      ) : terms.length === 0 ? (
        <StateView
          icon={CalendarRange}
          title={search ? t("terms.empty_search_title") : t("terms.empty_title")}
          description={search ? t("common.empty_search_hint") : t("terms.empty_body")}
          actions={
            !search ? (
              <PermissionGuard permission="ACADEMIC_TERM_MANAGE">
                <Button onClick={openCreate}>
                  <Plus aria-hidden /> {t("terms.add")}
                </Button>
              </PermissionGuard>
            ) : undefined
          }
        />
      ) : (
        <div className={isFetching ? "opacity-70 transition-opacity" : undefined}>
          <AcademicTermTable
            terms={terms}
            onEdit={(term) => {
              setEditing(term);
              setFormOpen(true);
            }}
            onSetCurrent={handleSetCurrent}
            onDelete={handleDelete}
          />
        </div>
      )}

      <PaginationBar page={page} pageSize={PAGE_SIZE} total={data?.count ?? 0} onPage={setPage} />

      <AcademicTermFormDialog open={formOpen} onOpenChange={setFormOpen} term={editing} />
    </AdminPage>
  );
}
