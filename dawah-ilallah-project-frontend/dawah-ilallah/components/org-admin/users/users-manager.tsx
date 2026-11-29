"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, FileQuestion, KeyRound, MoreHorizontal, Pencil, Plus, Power, Trash2, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { deleteUser, sendPasswordResetLink, updateUser, type User } from "@/lib/api/users";
import { orgKeys, useAllRoles, useUsersList } from "@/lib/queries/org";
import { useAuthStore } from "@/store/auth-store";
import {
  FilterSelect,
  PageShell,
  PaginationBar,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  Toolbar,
  apiErrorMessage,
  useDateFormat,
  useDebouncedValue,
} from "@/components/org-admin/shared/kit";
import { UserFormDialog } from "./user-form-dialog";
import { safeImageSrc } from "@/lib/utils";

const initials = (name: string) => {
  const p = name.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

export function UsersManager() {
  const t = useTranslations("orgAdmin.users");
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const qc = useQueryClient();
  const dates = useDateFormat();
  const me = useAuthStore((s) => s.user);

  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [ordering, setOrdering] = useState("-id");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const debounced = useDebouncedValue(search);
  const rolesQ = useAllRoles();
  const roleName = useMemo(() => new Map((rolesQ.data ?? []).map((r) => [r.id, r.name])), [rolesQ.data]);
  const { data, isLoading, isError, isFetching, refetch } = useUsersList({
    page,
    page_size: pageSize,
    search: debounced,
    role,
    status,
    ordering,
  });
  const users = data?.results ?? [];
  const total = data?.count ?? 0;
  const filtered = Boolean(debounced || role !== "all" || status !== "all");

  const refresh = () => qc.invalidateQueries({ queryKey: orgKeys.usersAll });
  const toggle = useMutation({
    mutationFn: (u: User) => updateUser(u.id, { is_active: !u.is_active }),
    onSuccess: (_d, u) => {
      refresh();
      toast.success(u.is_active ? t("toast_deactivated") : t("toast_activated"));
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_update_failed"))),
  });
  const remove = useMutation({
    mutationFn: (u: User) => deleteUser(u.id),
    onSuccess: () => {
      refresh();
      toast.success(t("toast_deleted"));
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_delete_failed"))),
  });

  const handleToggle = async (u: User) => {
    if (u.is_active) {
      const ok = await confirm({
        title: t("deactivate_title"),
        description: t("deactivate_body", { name: u.full_name }),
        confirmLabel: tCommon("deactivate"),
        destructive: true,
      });
      if (!ok) return;
    }
    toggle.mutate(u);
  };
  const handleDelete = async (u: User) => {
    const ok = await confirm({ title: t("delete_title"), description: t("delete_body", { name: u.full_name }), destructive: true });
    if (ok) remove.mutate(u);
  };
  const handleReset = async (u: User) => {
    if (!u.email) return;
    try {
      await sendPasswordResetLink(u.email);
      toast.success(t("toast_reset_sent", { email: u.email }));
    } catch (e) {
      toast.error(apiErrorMessage(e, tCommon("toast_update_failed")));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (u: User) => {
    setEditing(u);
    setFormOpen(true);
  };
  const reset = () => {
    setSearch("");
    setRole("all");
    setStatus("all");
    setPage(1);
  };

  return (
    <PageShell>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={openCreate}>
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
          label={t("filter_role")}
          value={role}
          onChange={(v) => {
            setRole(v);
            setPage(1);
          }}
          options={[{ value: "all", label: t("role_all") }, ...(rolesQ.data ?? []).map((r) => ({ value: String(r.id), label: r.name }))]}
        />
        <FilterSelect
          label={tCommon("status")}
          value={status}
          onChange={(v) => {
            setStatus(v as typeof status);
            setPage(1);
          }}
          options={[
            { value: "all", label: tCommon("status_all") },
            { value: "active", label: tCommon("active") },
            { value: "inactive", label: tCommon("inactive") },
          ]}
        />
        <FilterSelect
          label={t("sort_label")}
          value={ordering}
          onChange={(v) => {
            setOrdering(v);
            setPage(1);
          }}
          options={[
            { value: "-id", label: t("sort_newest") },
            { value: "id", label: t("sort_oldest") },
            { value: "full_name", label: t("sort_name") },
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
      ) : users.length === 0 ? (
        filtered ? (
          <StateView
            icon={FileQuestion}
            title={tCommon("no_matches_title")}
            description={tCommon("no_matches_body")}
            actions={
              <Button variant="outline" onClick={reset}>
                {tCommon("clear_filters")}
              </Button>
            }
          />
        ) : (
          <StateView
            icon={Users}
            title={t("empty_title")}
            description={t("empty_body")}
            actions={
              <Button onClick={openCreate}>
                <Plus aria-hidden />
                {t("create")}
              </Button>
            }
          />
        )
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("col_user")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("col_contact")}</TableHead>
                <TableHead>{t("col_roles")}</TableHead>
                <TableHead>{tCommon("status")}</TableHead>
                <TableHead className="hidden lg:table-cell">{t("col_joined")}</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">{tCommon("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const isMe = me?.id === u.id;
                const names = (u.roles ?? []).map((r) => (typeof r === "number" ? roleName.get(r) : String(r))).filter(Boolean) as string[];
                return (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          {safeImageSrc(u.profile_photo) ? <AvatarImage src={safeImageSrc(u.profile_photo)} alt="" /> : null}
                          <AvatarFallback className="text-xs font-semibold">{initials(u.full_name || u.username) || "?"}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {u.full_name}
                            {isMe ? <span className="ml-2 text-xs font-normal text-muted-foreground">{t("you")}</span> : null}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {u.is_nirf_staff ? `NIRF · ${u.nirf_staff_id || u.username}` : `@${u.username}`}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <p className="truncate text-sm">{u.email || "—"}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">{u.phone || "—"}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {names.length ? (
                          names.map((n) => (
                            <StatusBadge key={n} tone="info" dot={false}>
                              {n}
                            </StatusBadge>
                          ))
                        ) : u.is_nirf_staff ? (
                          <StatusBadge tone="neutral" dot={false}>{t("nirf_pending")}</StatusBadge>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={u.is_active ? "success" : "neutral"}>{u.is_active ? tCommon("active") : tCommon("inactive")}</StatusBadge>
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">{dates.date(u.created_at)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={tCommon("more_actions_for", { name: u.full_name })}>
                            <MoreHorizontal aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => openEdit(u)}>
                            <Pencil aria-hidden />
                            {tCommon("edit")}
                          </DropdownMenuItem>
                          {u.email ? (
                            <DropdownMenuItem onSelect={() => void handleReset(u)}>
                              <KeyRound aria-hidden />
                              {t("send_reset")}
                            </DropdownMenuItem>
                          ) : null}
                          {!isMe ? (
                            <>
                              <DropdownMenuItem onSelect={() => void handleToggle(u)}>
                                <Power aria-hidden />
                                {u.is_active ? tCommon("deactivate") : tCommon("activate")}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => void handleDelete(u)}>
                                <Trash2 aria-hidden />
                                {tCommon("delete")}
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
          />
        </div>
      )}

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />
    </PageShell>
  );
}
