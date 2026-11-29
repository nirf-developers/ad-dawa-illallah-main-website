"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { createRole, updateRole, type BackendRole, type Permission } from "@/lib/api/roles";
import { orgKeys, useAllPermissions } from "@/lib/queries/org";
import { useAuthStore } from "@/store/auth-store";
import { Field, SearchInput, apiErrorMessage, apiFieldErrors } from "@/components/org-admin/shared/kit";
import { Skeleton } from "@/components/ui/skeleton";


/** Create / edit a role with a permission matrix grouped by module. */
export function RoleEditorSheet({
  open,
  onOpenChange,
  role,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: BackendRole | null;
}) {
  const t = useTranslations("orgAdmin.roles");
  const tCommon = useTranslations("orgAdmin.common");
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const isSuper = Boolean(me?.is_super_admin);
  const held = useMemo(() => new Set(me?.permission_codes ?? []), [me?.permission_codes]);
  const permsQ = useAllPermissions(open);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setName(role?.name ?? "");
    setDescription(role?.description ?? "");
    setSelected(new Set(role?.permissions ?? []));
    setFilter("");
    setErrors({});
  }, [open, role]);

  const locked = role?.code === "super_admin" && !isSuper;
  const canGrant = (p: Permission) => isSuper || held.has(p.code);

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const map = new Map<string, Permission[]>();
    for (const p of permsQ.data ?? []) {
      if (q && !`${p.code} ${p.description} ${p.module}`.toLowerCase().includes(q)) continue;
      const list = map.get(p.module) ?? [];
      list.push(p);
      map.set(p.module, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [permsQ.data, filter]);

  const toggle = (id: number, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const toggleGroup = (perms: Permission[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      for (const p of perms) {
        if (!canGrant(p)) continue;
        if (on) next.add(p.id);
        else next.delete(p.id);
      }
      return next;
    });

  const save = useMutation({
    mutationFn: () => {
      const payload = { name: name.trim(), description: description.trim() || null, permissions: [...selected] };
      return role ? updateRole(role.id, payload) : createRole(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.roles });
      qc.invalidateQueries({ queryKey: orgKeys.usersAll });
      toast.success(role ? t("toast_updated") : t("toast_created"));
      onOpenChange(false);
    },
    onError: (e) => {
      setErrors(apiFieldErrors(e));
      toast.error(apiErrorMessage(e, tCommon("toast_save_failed")));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrors({ name: tCommon("error_required") });
      return;
    }
    save.mutate();
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-2xl">
        <SheetHeader className="border-b">
          <SheetTitle>{role ? t("edit_title") : t("create_title")}</SheetTitle>
          <SheetDescription>{t("editor_description")}</SheetDescription>
        </SheetHeader>

        <form id="role-form" onSubmit={submit} noValidate className="flex-1 space-y-6 overflow-y-auto p-4">
          {locked ? (
            <p className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning" role="alert">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t("locked_notice")}
            </p>
          ) : null}
          <div className="grid gap-4">
            <Field label={t("field_name")} required error={errors.name}>
              {(a) => <Input {...a} value={name} disabled={locked} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label={t("field_description")} error={errors.description}>
              {(a) => <Textarea {...a} rows={2} value={description} disabled={locked} onChange={(e) => setDescription(e.target.value)} />}
            </Field>
          </div>

          <section aria-labelledby="perm-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="perm-heading" className="text-sm font-semibold">
                  {t("permissions_title")}
                </h3>
                <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
                  {t("permissions_selected", { count: selected.size, total: permsQ.data?.length ?? 0 })}
                </p>
              </div>
              <SearchInput value={filter} onChange={setFilter} placeholder={t("permissions_search")} className="sm:max-w-56" />
            </div>
            {!isSuper ? <p className="text-xs text-muted-foreground">{t("grant_limit_hint")}</p> : null}

            {permsQ.isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : permsQ.isError ? (
              <p className="text-sm text-destructive">{tCommon("load_error_body")}</p>
            ) : groups.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tCommon("no_matches_body")}</p>
            ) : (
              groups.map(([module, perms]) => {
                const grantable = perms.filter(canGrant);
                const count = perms.filter((p) => selected.has(p.id)).length;
                const all = grantable.length > 0 && grantable.every((p) => selected.has(p.id));
                const some = !all && grantable.some((p) => selected.has(p.id));
                return (
                  <fieldset key={module} className="rounded-xl border" disabled={locked}>
                    <legend className="sr-only">{module}</legend>
                    <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
                      <label className="flex items-center gap-2 text-sm font-medium capitalize">
                        <Checkbox
                          checked={all ? true : some ? "indeterminate" : false}
                          disabled={grantable.length === 0}
                          onCheckedChange={(v) => toggleGroup(perms, v === true)}
                          aria-label={t("select_module", { module })}
                        />
                        {module.replace(/[_-]/g, " ")}
                      </label>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {count}/{perms.length}
                      </span>
                    </div>
                    <ul className="divide-y">
                      {perms.map((p) => {
                        const allowed = canGrant(p);
                        const id = `perm-${p.id}`;
                        return (
                          <li key={p.id} className="flex items-start gap-3 px-3 py-2">
                            <Checkbox
                              id={id}
                              className="mt-0.5"
                              checked={selected.has(p.id)}
                              disabled={!allowed && !selected.has(p.id)}
                              onCheckedChange={(v) => toggle(p.id, v === true)}
                            />
                            <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-sm">
                              <code className="text-xs font-semibold text-foreground">{p.code}</code>
                              {p.description ? <span className="mt-0.5 block text-xs text-muted-foreground">{p.description}</span> : null}
                              {!allowed ? <span className="mt-0.5 block text-xs text-warning">{t("not_held")}</span> : null}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                );
              })
            )}
          </section>
        </form>

        <SheetFooter className="flex-row justify-end border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="role-form" disabled={save.isPending || locked}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {role ? tCommon("save_changes") : t("create")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
