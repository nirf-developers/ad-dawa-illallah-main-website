"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createUser, updateUser, type User } from "@/lib/api/users";
import { useAllInstitutions, useAllPermissions, useAllRoles, orgKeys } from "@/lib/queries/org";
import { useAuthStore } from "@/store/auth-store";
import { Field, FormSection, apiErrorMessage, apiFieldErrors } from "@/components/org-admin/shared/kit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NONE = "none";

type FormState = {
  username: string;
  full_name: string;
  email: string;
  phone: string;
  password: string;
  gender: string;
  date_of_birth: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  role: string;
  institution: string;
  is_active: boolean;
};

const empty: FormState = {
  username: "",
  full_name: "",
  email: "",
  phone: "",
  password: "",
  gender: "",
  date_of_birth: "",
  address: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  role: "",
  institution: NONE,
  is_active: true,
};

/** Create / edit dialog. Only roles the caller is allowed to grant are offered. */
export function UserFormDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User | null;
}) {
  const t = useTranslations("orgAdmin.users");
  const tCommon = useTranslations("orgAdmin.common");
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const isSuper = Boolean(me?.is_super_admin);
  const rolesQ = useAllRoles(open);
  const permsQ = useAllPermissions(open);
  const instQ = useAllInstitutions(open && isSuper);
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const editing = Boolean(user);
  const editingSelf = Boolean(user && me && user.id === me.id);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(
      user
        ? {
            username: user.username,
            full_name: user.full_name,
            email: user.email ?? "",
            phone: user.phone ?? "",
            password: "",
            gender: user.gender ?? "",
            date_of_birth: user.date_of_birth ? user.date_of_birth.slice(0, 10) : "",
            address: user.address ?? "",
            emergency_contact_name: user.emergency_contact_name ?? "",
            emergency_contact_phone: user.emergency_contact_phone ?? "",
            role: user.roles?.length ? String(user.roles[0]) : "",
            institution: user.institution ? String(user.institution) : NONE,
            is_active: user.is_active,
          }
        : empty
    );
  }, [open, user]);

  /** Roles the caller can grant: nothing carrying permissions they do not hold; super_admin only for super admins. */
  const grantable = useMemo(() => {
    const roles = rolesQ.data ?? [];
    if (isSuper) return roles;
    const held = new Set(me?.permission_codes ?? []);
    const codeById = new Map((permsQ.data ?? []).map((p) => [p.id, p.code]));
    return roles.filter((r) => {
      if (r.code === "super_admin") return false;
      // Matches the backend: user managers may always create learner (student) accounts.
      if (r.code === "student") return true;
      return r.permissions.every((id) => {
        const code = codeById.get(id);
        return code ? held.has(code) : false;
      });
    });
  }, [rolesQ.data, permsQ.data, isSuper, me?.permission_codes]);

  // Keep the user's current role selectable (read-only context) even if it is not grantable.
  const roleOptions = useMemo(() => {
    const current = rolesQ.data?.find((r) => String(r.id) === form.role);
    return current && !grantable.some((r) => r.id === current.id) ? [current, ...grantable] : grantable;
  }, [grantable, rolesQ.data, form.role]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useMutation({
    mutationFn: async () => {
      const base = {
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        gender: form.gender || null,
        date_of_birth: form.date_of_birth || null,
        address: form.address.trim() || null,
        emergency_contact_name: form.emergency_contact_name.trim() || null,
        emergency_contact_phone: form.emergency_contact_phone.trim() || null,
        is_active: form.is_active,
        ...(form.role && !editingSelf ? { roles: [Number(form.role)] } : {}),
        ...(isSuper ? { institution: form.institution === NONE ? null : Number(form.institution) } : {}),
      };
      if (user) return updateUser(user.id, base);
      return createUser({ ...base, username: form.username.trim(), password: form.password } as Parameters<typeof createUser>[0]);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.usersAll });
      toast.success(editing ? t("toast_updated") : t("toast_created"));
      onOpenChange(false);
    },
    onError: (e) => {
      setErrors(apiFieldErrors(e));
      toast.error(apiErrorMessage(e, tCommon("toast_save_failed")));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!editing && !form.username.trim()) next.username = tCommon("error_required");
    if (!form.full_name.trim()) next.full_name = tCommon("error_required");
    if (form.email && !EMAIL_RE.test(form.email)) next.email = tCommon("error_email");
    if (!editing && form.password.length < 8) next.password = t("error_password");
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{editing ? t("edit_description") : t("create_description")}</DialogDescription>
        </DialogHeader>
        <form id="user-form" onSubmit={submit} noValidate className="space-y-6">
          <FormSection title={t("section_account")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("field_username")} required={!editing} error={errors.username}>
                {(a) => (
                  <Input {...a} autoComplete="off" disabled={editing} value={form.username} onChange={(e) => set("username", e.target.value)} />
                )}
              </Field>
              <Field label={t("field_full_name")} required error={errors.full_name}>
                {(a) => <Input {...a} value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />}
              </Field>
              <Field label={t("field_email")} error={errors.email}>
                {(a) => <Input {...a} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}
              </Field>
              <Field label={t("field_phone")} error={errors.phone}>
                {(a) => <Input {...a} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
              </Field>
              {!editing ? (
                <Field label={t("field_password")} required error={errors.password} hint={t("password_hint")} className="sm:col-span-2">
                  {(a) => (
                    <Input {...a} type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} />
                  )}
                </Field>
              ) : null}
            </div>
          </FormSection>

          <FormSection title={t("section_access")} description={t("section_access_hint")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("field_role")} error={errors.roles} hint={editingSelf ? t("role_self_hint") : undefined}>
                {(a) => (
                  <Select value={form.role} onValueChange={(v) => set("role", v)} disabled={editingSelf}>
                    <SelectTrigger {...a} className="w-full">
                      <SelectValue placeholder={rolesQ.isLoading ? tCommon("loading") : t("role_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </Field>
              {isSuper ? (
                <Field label={t("field_institution")} error={errors.institution}>
                  {(a) => (
                    <Select value={form.institution} onValueChange={(v) => set("institution", v)}>
                      <SelectTrigger {...a} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>{t("institution_none")}</SelectItem>
                        {(instQ.data ?? []).map((i) => (
                          <SelectItem key={i.id} value={String(i.id)}>
                            {i.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </Field>
              ) : null}
              <div className="flex items-start justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
                <div>
                  <Label htmlFor="user-active">{tCommon("active")}</Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t("active_hint")}</p>
                </div>
                <Switch id="user-active" checked={form.is_active} disabled={editingSelf} onCheckedChange={(v) => set("is_active", v)} />
              </div>
            </div>
          </FormSection>

          <FormSection title={t("section_personal")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("field_gender")}>
                {(a) => (
                  <Select value={form.gender.toLowerCase() || NONE} onValueChange={(v) => set("gender", v === NONE ? "" : v)}>
                    <SelectTrigger {...a} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{t("gender_unspecified")}</SelectItem>
                      <SelectItem value="male">{t("gender_male")}</SelectItem>
                      <SelectItem value="female">{t("gender_female")}</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </Field>
              <Field label={t("field_dob")} error={errors.date_of_birth}>
                {(a) => <Input {...a} type="date" value={form.date_of_birth} onChange={(e) => set("date_of_birth", e.target.value)} />}
              </Field>
              <Field label={t("field_address")} error={errors.address} className="sm:col-span-2">
                {(a) => <Textarea {...a} rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} />}
              </Field>
              <Field label={t("field_emergency_name")} error={errors.emergency_contact_name}>
                {(a) => (
                  <Input {...a} value={form.emergency_contact_name} onChange={(e) => set("emergency_contact_name", e.target.value)} />
                )}
              </Field>
              <Field label={t("field_emergency_phone")} error={errors.emergency_contact_phone}>
                {(a) => (
                  <Input {...a} type="tel" value={form.emergency_contact_phone} onChange={(e) => set("emergency_contact_phone", e.target.value)} />
                )}
              </Field>
            </div>
          </FormSection>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="user-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {editing ? tCommon("save_changes") : t("create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
