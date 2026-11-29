"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  FileQuestion,
  ImageIcon,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Power,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { useContentList, useContentMutations, type BranchItem } from "@/lib/queries/org";
import {
  CardGridSkeleton,
  Field,
  FilterSelect,
  PageShell,
  PaginationBar,
  SearchInput,
  StatusBadge,
  Toolbar,
  apiErrorMessage,
  apiFieldErrors,
  paginate,
} from "@/components/org-admin/shared/kit";
import { ImageField } from "@/components/org-admin/shared/image-field";

const PAGE_SIZE = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function BranchesManager() {
  const t = useTranslations("orgAdmin.branches");
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const { data, isLoading, isError, refetch, isFetching } = useContentList("branches");
  const { patch, remove } = useContentMutations("branches");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const branches = useMemo(() => data ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches
      .filter((b) => {
        if (q && !`${b.name} ${b.code} ${b.address ?? ""}`.toLowerCase().includes(q)) return false;
        if (status === "active" && !b.is_active) return false;
        if (status === "inactive" && b.is_active) return false;
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [branches, search, status]);
  const activeCount = branches.filter((b) => b.is_active).length;

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (b: BranchItem) => {
    setEditing(b);
    setFormOpen(true);
  };

  const toggleActive = (b: BranchItem) =>
    patch.mutate(
      { id: b.id, payload: { is_active: !b.is_active } },
      {
        onSuccess: () => toast.success(b.is_active ? t("toast_deactivated") : t("toast_activated")),
        onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_update_failed"))),
      }
    );

  const handleDelete = async (b: BranchItem) => {
    const ok = await confirm({ title: t("delete_title"), description: t("delete_body", { name: b.name }), destructive: true });
    if (!ok) return;
    remove.mutate(b.id, {
      onSuccess: () => toast.success(t("toast_deleted")),
      onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_delete_failed"))),
    });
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

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
        {!isLoading && !isError ? (
          <p className="text-sm tabular-nums text-muted-foreground">
            {t("counts", { total: branches.length, active: activeCount })}
          </p>
        ) : null}
      </div>

      {isLoading ? (
        <CardGridSkeleton />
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
      ) : branches.length === 0 ? (
        <StateView
          icon={MapPin}
          title={t("empty_title")}
          description={t("empty_body")}
          actions={
            <Button onClick={openCreate}>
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
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setStatus("all");
              }}
            >
              {tCommon("clear_filters")}
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginate(filtered, page, PAGE_SIZE).map((b) => (
              <li key={b.id} className="flex flex-col overflow-hidden rounded-xl border bg-card">
                <div className="relative aspect-[16/9] bg-muted">
                  {b.cover_pic ? (
                    // eslint-disable-next-line @next/next/no-img-element -- arbitrary remote hosts
                    <img src={b.cover_pic} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageIcon className="size-8" aria-hidden />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <StatusBadge tone={b.is_active ? "success" : "neutral"} className="shadow-sm">
                      {b.is_active ? tCommon("active") : tCommon("inactive")}
                    </StatusBadge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold leading-snug text-foreground">{b.name}</h2>
                    <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">{b.code}</code>
                  </div>
                  <dl className="space-y-1 text-sm text-muted-foreground">
                    {b.address ? (
                      <div className="flex gap-2">
                        <dt className="sr-only">{t("field_address")}</dt>
                        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <dd className="line-clamp-2">{b.address}</dd>
                      </div>
                    ) : null}
                    {b.phone ? (
                      <div className="flex gap-2">
                        <dt className="sr-only">{t("field_phone")}</dt>
                        <Phone className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <dd className="tabular-nums">{b.phone}</dd>
                      </div>
                    ) : null}
                    {b.email ? (
                      <div className="flex gap-2">
                        <dt className="sr-only">{t("field_email")}</dt>
                        <Mail className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        <dd className="truncate">{b.email}</dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <Button variant="outline" size="sm" onClick={() => openEdit(b)}>
                      <Pencil aria-hidden />
                      {tCommon("edit")}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={tCommon("more_actions_for", { name: b.name })}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => toggleActive(b)}>
                          <Power aria-hidden />
                          {b.is_active ? tCommon("deactivate") : tCommon("activate")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => void handleDelete(b)}>
                          <Trash2 aria-hidden />
                          {tCommon("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="rounded-xl border bg-card">
            <PaginationBar page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </div>
        </div>
      )}

      <BranchFormDialog open={formOpen} onOpenChange={setFormOpen} branch={editing} />
    </PageShell>
  );
}

function BranchFormDialog({
  open,
  onOpenChange,
  branch,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branch: BranchItem | null;
}) {
  const t = useTranslations("orgAdmin.branches");
  const tCommon = useTranslations("orgAdmin.common");
  const { save } = useContentMutations("branches");
  const [form, setForm] = useState({ name: "", code: "", address: "", phone: "", email: "", cover_pic: "", is_active: true });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      name: branch?.name ?? "",
      code: branch?.code ?? "",
      address: branch?.address ?? "",
      phone: branch?.phone ?? "",
      email: branch?.email ?? "",
      cover_pic: branch?.cover_pic ?? "",
      is_active: branch?.is_active ?? true,
    });
    setErrors({});
  }, [open, branch]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = tCommon("error_required");
    if (!form.code.trim()) next.code = tCommon("error_required");
    if (form.email && !EMAIL_RE.test(form.email)) next.email = tCommon("error_email");
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate(
      {
        id: branch?.id,
        payload: {
          name: form.name.trim(),
          code: form.code.trim(),
          address: form.address,
          phone: form.phone,
          email: form.email,
          cover_pic: form.cover_pic || null,
          is_active: form.is_active,
        },
      },
      {
        onSuccess: () => {
          toast.success(branch ? t("toast_updated") : t("toast_created"));
          onOpenChange(false);
        },
        onError: (err) => {
          setErrors(apiFieldErrors(err));
          toast.error(apiErrorMessage(err, tCommon("toast_save_failed")));
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{branch ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{t("form_description")}</DialogDescription>
        </DialogHeader>
        <form id="branch-form" onSubmit={submit} noValidate className="grid gap-5 md:grid-cols-[1fr_16rem]">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("field_name")} required error={errors.name}>
                {(a) => <Input {...a} value={form.name} onChange={(e) => set("name", e.target.value)} />}
              </Field>
              <Field label={t("field_code")} required error={errors.code} hint={t("code_hint")}>
                {(a) => <Input {...a} value={form.code} onChange={(e) => set("code", e.target.value)} />}
              </Field>
              <Field label={t("field_phone")} error={errors.phone}>
                {(a) => <Input {...a} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
              </Field>
              <Field label={t("field_email")} error={errors.email}>
                {(a) => <Input {...a} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}
              </Field>
            </div>
            <Field label={t("field_address")} error={errors.address}>
              {(a) => <Textarea {...a} rows={3} value={form.address} onChange={(e) => set("address", e.target.value)} />}
            </Field>
            <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
              <div>
                <Label htmlFor="branch-active">{tCommon("active")}</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">{t("active_hint")}</p>
              </div>
              <Switch id="branch-active" checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
            </div>
          </div>
          <ImageField label={t("field_cover")} value={form.cover_pic} onChange={(v) => set("cover_pic", v)} purpose="branch_cover" />
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="branch-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {branch ? tCommon("save_changes") : t("create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
