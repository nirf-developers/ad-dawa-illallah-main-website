"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Building2, FileQuestion, MoreHorizontal, Network, Pencil, Plus, Power, Trash2 } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { deleteInstitution, partialUpdateInstitution, type Institution } from "@/lib/api/institutions";
import { orgKeys, useAllInstitutions } from "@/lib/queries/org";
import {
  FilterSelect,
  PageShell,
  PaginationBar,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  Toolbar,
  apiErrorMessage,
  paginate,
} from "@/components/org-admin/shared/kit";
import { InstitutionFormDialog } from "./institution-form-dialog";

export function InstitutionsManager() {
  const t = useTranslations("orgAdmin.institutions");
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { data, isLoading, isError, isFetching, refetch } = useAllInstitutions();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [editing, setEditing] = useState<Institution | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const all = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter((i) => {
        if (q && !`${i.name} ${i.code} ${i.address ?? ""}`.toLowerCase().includes(q)) return false;
        if (type !== "all" && i.type !== type) return false;
        if (status === "active" && !i.is_active) return false;
        if (status === "inactive" && i.is_active) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [all, search, type, status]);

  const refresh = () => qc.invalidateQueries({ queryKey: orgKeys.institutions });
  const toggle = useMutation({
    mutationFn: (i: Institution) => partialUpdateInstitution(i.id, { is_active: !i.is_active }),
    onSuccess: (_d, i) => {
      refresh();
      toast.success(i.is_active ? t("toast_deactivated") : t("toast_activated"));
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_update_failed"))),
  });
  const remove = useMutation({
    mutationFn: (i: Institution) => deleteInstitution(i.id),
    onSuccess: () => {
      refresh();
      toast.success(t("toast_deleted"));
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_delete_failed"))),
  });

  const handleDelete = async (i: Institution) => {
    const ok = await confirm({ title: t("delete_title"), description: t("delete_body", { name: i.name }), destructive: true });
    if (ok) remove.mutate(i);
  };
  const openForm = (i: Institution | null) => {
    setEditing(i);
    setFormOpen(true);
  };
  const filtersActive = Boolean(search || type !== "all" || status !== "all");
  const typeTone = { main: "info", branch: "success", affiliate: "neutral" } as const;

  return (
    <PageShell>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus aria-hidden />
            {t("create")}
          </Button>
        }
      />
      <Toolbar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder={t("search_placeholder")}
        />
        <FilterSelect
          label={t("field_type")}
          value={type}
          onChange={(v) => {
            setType(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: t("type_all") },
            { value: "main", label: t("type.main") },
            { value: "branch", label: t("type.branch") },
            { value: "affiliate", label: t("type.affiliate") },
          ]}
        />
        <FilterSelect
          label={tCommon("status")}
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: tCommon("status_all") },
            { value: "active", label: tCommon("active") },
            { value: "inactive", label: tCommon("inactive") },
          ]}
        />
      </Toolbar>

      {isLoading ? (
        <TableSkeleton columns={5} />
      ) : isError ? (
        <StateView
          icon={AlertTriangle}
          tone="danger"
          title={tCommon("load_error_title")}
          description={tCommon("load_error_body")}
          actions={
            <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
              {tCommon("retry")}
            </Button>
          }
        />
      ) : all.length === 0 ? (
        <StateView
          icon={Building2}
          title={t("empty_title")}
          description={t("empty_body")}
          actions={
            <Button onClick={() => openForm(null)}>
              <Plus aria-hidden />
              {t("create")}
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <StateView
          icon={FileQuestion}
          title={tCommon("no_matches_title")}
          description={tCommon("no_matches_body")}
          actions={
            filtersActive ? (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setType("all");
                  setStatus("all");
                }}
              >
                {tCommon("clear_filters")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("col_institution")}</TableHead>
                <TableHead>{t("field_type")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("col_contact")}</TableHead>
                <TableHead>{tCommon("status")}</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">{tCommon("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginate(filtered, page, pageSize).map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <Link href={`/institutions/${i.id}`} className="font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:underline">
                      {i.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      <code>{i.code}</code>
                      {i.parent_institution_name ? ` · ${t("parent_of", { name: i.parent_institution_name })}` : ""}
                    </p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={typeTone[i.type]} dot={false}>
                      {t(`type.${i.type}`)}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <p className="truncate text-sm">{i.email || "—"}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">{i.phone || "—"}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={i.is_active ? "success" : "neutral"}>{i.is_active ? tCommon("active") : tCommon("inactive")}</StatusBadge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label={tCommon("more_actions_for", { name: i.name })}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/institutions/${i.id}`}>
                            <Network aria-hidden />
                            {t("open_details")}
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => openForm(i)}>
                          <Pencil aria-hidden />
                          {tCommon("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => toggle.mutate(i)}>
                          <Power aria-hidden />
                          {i.is_active ? tCommon("deactivate") : tCommon("activate")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => void handleDelete(i)}>
                          <Trash2 aria-hidden />
                          {tCommon("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
          />
        </div>
      )}

      <InstitutionFormDialog open={formOpen} onOpenChange={setFormOpen} institution={editing} />
    </PageShell>
  );
}
