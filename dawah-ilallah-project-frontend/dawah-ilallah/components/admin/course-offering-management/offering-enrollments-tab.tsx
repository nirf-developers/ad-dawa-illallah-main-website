"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, MoreHorizontal, RefreshCw, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import type { CourseOffering } from "@/lib/api/course-offerings";
import type { Enrollment, StudentInfo } from "@/lib/api/enrollments";
import type { User } from "@/lib/api/users";
import {
  type BulkResult,
  enrollmentStudentId,
  useEnrollStudents,
  useOfferingRoster,
  useRemoveEnrollments,
  useUpdateEnrollmentStatus,
} from "@/lib/queries/academics";
import { StateView } from "@/components/app-shell/state-view";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CapacityMeter, FilterToolbar, Panel, SearchInput, TableSkeleton } from "@/components/academics-admin/list-parts";
import { EnrollmentStatusBadge } from "@/components/academics-admin/status-badge";
import { UserAvatar, UserSearchList } from "@/components/academics-admin/user-search-list";
import { useAcademicFormat } from "@/components/academics-admin/utils";

const STATUSES: Enrollment["status"][] = ["pending", "active", "completed", "dropped", "failed"];

export function studentOf(e: Enrollment): { id: number; name: string; email: string; photo?: string | null } {
  const s = e.student;
  if (typeof s === "object" && s !== null) {
    const info = s as StudentInfo;
    return { id: info.id, name: info.full_name || info.username, email: info.email, photo: info.profile_photo };
  }
  return {
    id: enrollmentStudentId(e),
    name: e.student_details?.full_name || `#${s}`,
    email: e.student_details?.email ?? "",
    photo: e.student_details?.profile_photo,
  };
}

/** Reports a bulk result as a toast: all good, or how many failed and why. */
function useBulkToast() {
  const t = useTranslations("academicsAdmin.enrollments");
  return (res: BulkResult, okKey: "toast_added" | "toast_updated" | "toast_removed") => {
    if (res.failed.length === 0) {
      toast.success(t(okKey, { count: res.ok }));
      return;
    }
    const reason = res.failed[0]?.message;
    if (res.ok > 0) toast.warning(t("toast_partial", { ok: res.ok, failed: res.failed.length }), { description: reason });
    else toast.error(t("toast_failed", { failed: res.failed.length }), { description: reason });
  };
}

function AddStudentsDialog({
  open,
  onOpenChange,
  offering,
  existing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offering: CourseOffering;
  existing: Set<number>;
}) {
  const t = useTranslations("academicsAdmin.enrollments");
  const tc = useTranslations("academicsAdmin.common");
  const enroll = useEnrollStudents(offering.id);
  const bulkToast = useBulkToast();
  const [picked, setPicked] = useState<Map<number, User>>(new Map());
  const [status, setStatus] = useState<"active" | "pending">("active");

  const seatsLeft = Math.max(0, offering.max_students - (offering.current_enrollment ?? 0));
  const over = picked.size > seatsLeft;

  const toggle = (u: User) =>
    setPicked((m) => {
      const next = new Map(m);
      if (next.has(u.id)) next.delete(u.id);
      else next.set(u.id, u);
      return next;
    });

  const submit = async () => {
    const res = await enroll.mutateAsync({ studentIds: [...picked.keys()], status });
    bulkToast(res, "toast_added");
    if (res.ok > 0) {
      setPicked(new Map());
      onOpenChange(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setPicked(new Map());
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("add_title")}</DialogTitle>
          <DialogDescription>{t("add_body", { seats: seatsLeft })}</DialogDescription>
        </DialogHeader>
        <UserSearchList label={t("add_list_label")} excludeIds={existing} selected={picked} onToggle={toggle} />
        <div className="flex items-center gap-3">
          <label htmlFor="enroll-status" className="text-sm font-medium">
            {t("add_as")}
          </label>
          <Select value={status} onValueChange={(v) => setStatus(v as "active" | "pending")}>
            <SelectTrigger id="enroll-status" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">{t("status_active")}</SelectItem>
              <SelectItem value="pending">{t("status_pending")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {over ? (
          <p className="text-sm text-warning" role="status">
            {t("over_capacity", { count: picked.size, seats: seatsLeft })}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} disabled={picked.size === 0 || enroll.isPending}>
            {enroll.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <UserPlus aria-hidden />}
            {t("add_submit", { count: picked.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The class roster of one offering: filter, add students, bulk status / remove. */
export function OfferingEnrollmentsTab({ offering }: { offering: CourseOffering }) {
  const t = useTranslations("academicsAdmin.enrollments");
  const tc = useTranslations("academicsAdmin.common");
  const confirm = useConfirm();
  const f = useAcademicFormat();
  const bulkToast = useBulkToast();
  const roster = useOfferingRoster(offering.id);
  const update = useUpdateEnrollmentStatus();
  const remove = useRemoveEnrollments();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [addOpen, setAddOpen] = useState(false);

  const all = useMemo(() => roster.data ?? [], [roster.data]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (!q) return true;
      const s = studentOf(e);
      return s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
    });
  }, [all, search, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of all) c[e.status] = (c[e.status] ?? 0) + 1;
    return c;
  }, [all]);

  const existing = useMemo(() => new Set(all.map(enrollmentStudentId)), [all]);
  const visibleIds = rows.map((e) => e.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someSelected = visibleIds.some((id) => selected.has(id));

  const toggleAll = (checked: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      visibleIds.forEach((id) => (checked ? next.add(id) : next.delete(id)));
      return next;
    });
  const toggleOne = (id: number) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setStatus = async (ids: number[], status: Enrollment["status"]) => {
    const res = await update.mutateAsync({ ids, status });
    bulkToast(res, "toast_updated");
    setSelected(new Set());
  };

  const removeIds = async (ids: number[]) => {
    const ok = await confirm({
      title: t("remove_title", { count: ids.length }),
      description: t("remove_body"),
      destructive: true,
    });
    if (!ok) return;
    const res = await remove.mutateAsync(ids);
    bulkToast(res, "toast_removed");
    setSelected(new Set());
  };

  const busy = update.isPending || remove.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-48 flex-1 sm:max-w-xs">
          <CapacityMeter used={offering.current_enrollment ?? all.filter((e) => e.status === "active").length} max={offering.max_students} />
        </div>
        <PermissionGuard permission="COURSES_MANAGE">
          <Button onClick={() => setAddOpen(true)}>
            <UserPlus aria-hidden /> {t("add_students")}
          </Button>
        </PermissionGuard>
      </div>

      <FilterToolbar
        canClear={!!search || statusFilter !== "all"}
        onClear={() => {
          setSearch("");
          setStatusFilter("all");
        }}
      >
        <SearchInput value={search} onSearch={setSearch} label={t("search_label")} placeholder={t("search_placeholder")} />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48" aria-label={tc("status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_statuses", { count: all.length })}</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status_${s}`)} ({counts[s] ?? 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterToolbar>

      {selected.size > 0 ? (
        <div role="region" aria-label={t("bulk_bar")} className="flex flex-wrap items-center gap-2 rounded-lg border bg-accent px-3 py-2">
          <span className="tabular text-sm font-medium">{t("selected", { count: selected.size })}</span>
          <PermissionGuard permission="COURSES_MANAGE">
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Select value="" onValueChange={(v) => setStatus([...selected], v as Enrollment["status"])} disabled={busy}>
                <SelectTrigger size="sm" className="w-40 bg-background" aria-label={t("set_status")}>
                  <SelectValue placeholder={t("set_status")} />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`status_${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" variant="destructive" disabled={busy} onClick={() => removeIds([...selected])}>
                <Trash2 aria-hidden /> {t("remove")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                {t("clear_selection")}
              </Button>
            </div>
          </PermissionGuard>
        </div>
      ) : null}

      {roster.isPending ? (
        <TableSkeleton cols={4} />
      ) : roster.isError ? (
        <StateView
          icon={Users}
          tone="danger"
          title={t("error_load")}
          description={tc("error_hint")}
          actions={
            <Button variant="outline" onClick={() => roster.refetch()}>
              <RefreshCw aria-hidden /> {tc("retry")}
            </Button>
          }
        />
      ) : all.length === 0 ? (
        <StateView
          icon={Users}
          title={t("empty_title")}
          description={t("empty_body")}
          actions={
            <PermissionGuard permission="COURSES_MANAGE">
              <Button onClick={() => setAddOpen(true)}>
                <UserPlus aria-hidden /> {t("add_students")}
              </Button>
            </PermissionGuard>
          }
        />
      ) : rows.length === 0 ? (
        <StateView icon={Users} title={t("empty_search_title")} description={tc("empty_search_hint")} />
      ) : (
        <Panel className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={(v) => toggleAll(!!v)}
                    aria-label={t("select_all")}
                  />
                </TableHead>
                <TableHead>{t("col_student")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("col_enrolled")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("col_source")}</TableHead>
                <TableHead>{tc("status")}</TableHead>
                <TableHead className="w-12 text-right">
                  <span className="sr-only">{tc("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => {
                const s = studentOf(e);
                return (
                  <TableRow key={e.id} data-state={selected.has(e.id) ? "selected" : undefined}>
                    <TableCell>
                      <Checkbox checked={selected.has(e.id)} onCheckedChange={() => toggleOne(e.id)} aria-label={t("select_one", { name: s.name })} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar name={s.name} photo={s.photo} />
                        <div className="min-w-0">
                          <div className="truncate font-medium">{s.name}</div>
                          <div className="truncate text-xs text-muted-foreground">{s.email}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">{f.date(e.enrollment_date)}</TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{t(`source_${e.enrollment_source}`)}</TableCell>
                    <TableCell>
                      <EnrollmentStatusBadge status={e.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <PermissionGuard permission="COURSES_MANAGE">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={tc("actions_for", { name: s.name })}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>{t("set_status")}</DropdownMenuLabel>
                            {STATUSES.filter((x) => x !== e.status).map((x) => (
                              <DropdownMenuItem key={x} onSelect={() => setStatus([e.id], x)}>
                                {t(`status_${x}`)}
                              </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem variant="destructive" onSelect={() => removeIds([e.id])}>
                              <Trash2 aria-hidden /> {t("remove")}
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
      )}

      <AddStudentsDialog open={addOpen} onOpenChange={setAddOpen} offering={offering} existing={existing} />
    </div>
  );
}
