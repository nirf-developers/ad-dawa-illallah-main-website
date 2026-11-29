"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, FileQuestion, Lock, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { deleteRole, type BackendRole } from "@/lib/api/roles";
import { orgKeys, useAllPermissions, useAllRoles } from "@/lib/queries/org";
import { CardGridSkeleton, PageShell, SearchInput, StatusBadge, Toolbar, apiErrorMessage } from "@/components/org-admin/shared/kit";
import { RoleEditorSheet } from "./role-editor-sheet";

const PROTECTED = new Set(["super_admin", "student"]);

export function RolesManager() {
  const t = useTranslations("orgAdmin.roles");
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { data, isLoading, isError, isFetching, refetch } = useAllRoles();
  const permsQ = useAllPermissions();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<BackendRole | null>(null);
  const [open, setOpen] = useState(false);

  const moduleOf = useMemo(() => new Map((permsQ.data ?? []).map((p) => [p.id, p.module])), [permsQ.data]);
  const roles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((r) => !q || `${r.name} ${r.description ?? ""}`.toLowerCase().includes(q));
  }, [data, search]);

  const remove = useMutation({
    mutationFn: (r: BackendRole) => deleteRole(r.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.roles });
      toast.success(t("toast_deleted"));
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_delete_failed"))),
  });

  const handleDelete = async (r: BackendRole) => {
    const ok = await confirm({ title: t("delete_title"), description: t("delete_body", { name: r.name }), destructive: true });
    if (ok) remove.mutate(r);
  };
  const openEditor = (r: BackendRole | null) => {
    setEditing(r);
    setOpen(true);
  };

  return (
    <PageShell>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => openEditor(null)}>
            <Plus aria-hidden />
            {t("create")}
          </Button>
        }
      />
      <Toolbar>
        <SearchInput value={search} onChange={setSearch} placeholder={t("search_placeholder")} />
      </Toolbar>

      {isLoading ? (
        <CardGridSkeleton count={6} />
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
      ) : roles.length === 0 ? (
        search ? (
          <StateView
            icon={FileQuestion}
            title={tCommon("no_matches_title")}
            description={tCommon("no_matches_body")}
            actions={
              <Button variant="outline" onClick={() => setSearch("")}>
                {tCommon("clear_filters")}
              </Button>
            }
          />
        ) : (
          <StateView
            icon={ShieldCheck}
            title={t("empty_title")}
            description={t("empty_body")}
            actions={
              <Button onClick={() => openEditor(null)}>
                <Plus aria-hidden />
                {t("create")}
              </Button>
            }
          />
        )
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => {
            const modules = [...new Set(r.permissions.map((id) => moduleOf.get(id)).filter(Boolean))] as string[];
            const isProtected = r.code ? PROTECTED.has(r.code) : false;
            return (
              <li key={r.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-2 font-semibold text-foreground">
                      <span className="truncate">{r.name}</span>
                      {isProtected ? <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-label={t("protected")} /> : null}
                    </h2>
                    {r.code ? <code className="text-xs text-muted-foreground">{r.code}</code> : null}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={tCommon("more_actions_for", { name: r.name })}>
                        <MoreHorizontal aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => openEditor(r)}>
                        <Pencil aria-hidden />
                        {tCommon("edit")}
                      </DropdownMenuItem>
                      {!isProtected ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => void handleDelete(r)}>
                            <Trash2 aria-hidden />
                            {tCommon("delete")}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{r.description || t("no_description")}</p>
                <div className="mt-auto space-y-2">
                  <p className="text-sm tabular-nums text-foreground">{t("permission_count", { count: r.permissions.length })}</p>
                  <div className="flex flex-wrap gap-1">
                    {modules.slice(0, 5).map((m) => (
                      <StatusBadge key={m} tone="neutral" dot={false} className="capitalize">
                        {m.replace(/[_-]/g, " ")}
                      </StatusBadge>
                    ))}
                    {modules.length > 5 ? (
                      <StatusBadge tone="neutral" dot={false}>
                        +{modules.length - 5}
                      </StatusBadge>
                    ) : null}
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openEditor(r)}>
                    <Pencil aria-hidden />
                    {t("manage_permissions")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <RoleEditorSheet open={open} onOpenChange={setOpen} role={editing} />
    </PageShell>
  );
}
