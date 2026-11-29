"use client";

import { useEffect, useState } from "react";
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
import { createInstitution, partialUpdateInstitution, type Institution, type InstitutionType } from "@/lib/api/institutions";
import { orgKeys, useAllInstitutions } from "@/lib/queries/org";
import { Field, apiErrorMessage, apiFieldErrors } from "@/components/org-admin/shared/kit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NONE = "none";

export function InstitutionFormDialog({
  open,
  onOpenChange,
  institution,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  institution: Institution | null;
}) {
  const t = useTranslations("orgAdmin.institutions");
  const tCommon = useTranslations("orgAdmin.common");
  const qc = useQueryClient();
  const all = useAllInstitutions(open);
  const [form, setForm] = useState({
    name: "",
    code: "",
    type: "main" as InstitutionType,
    parent: NONE,
    address: "",
    phone: "",
    email: "",
    website_url: "",
    is_active: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      name: institution?.name ?? "",
      code: institution?.code ?? "",
      type: institution?.type ?? "main",
      parent: institution?.parent_institution ? String(institution.parent_institution) : NONE,
      address: institution?.address ?? "",
      phone: institution?.phone ?? "",
      email: institution?.email ?? "",
      website_url: institution?.website_url ?? "",
      is_active: institution?.is_active ?? true,
    });
    setErrors({});
  }, [open, institution]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        type: form.type,
        parent_institution: form.parent === NONE ? null : Number(form.parent),
        address: form.address,
        phone: form.phone,
        email: form.email,
        website_url: form.website_url,
        is_active: form.is_active,
      };
      return institution ? partialUpdateInstitution(institution.id, payload) : createInstitution(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.institutions });
      toast.success(institution ? t("toast_updated") : t("toast_created"));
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
    if (!form.name.trim()) next.name = tCommon("error_required");
    if (!form.code.trim()) next.code = tCommon("error_required");
    if (form.email && !EMAIL_RE.test(form.email)) next.email = tCommon("error_email");
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  };

  const parents = (all.data ?? []).filter((i) => i.id !== institution?.id);

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{institution ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{t("form_description")}</DialogDescription>
        </DialogHeader>
        <form id="institution-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label={t("field_name")} required error={errors.name}>
            {(a) => <Input {...a} value={form.name} onChange={(e) => set("name", e.target.value)} />}
          </Field>
          <Field label={t("field_code")} required error={errors.code} hint={t("code_hint")}>
            {(a) => <Input {...a} value={form.code} onChange={(e) => set("code", e.target.value)} />}
          </Field>
          <Field label={t("field_type")} error={errors.type}>
            {(a) => (
              <Select value={form.type} onValueChange={(v) => set("type", v as InstitutionType)}>
                <SelectTrigger {...a} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["main", "branch", "affiliate"] as const).map((v) => (
                    <SelectItem key={v} value={v}>
                      {t(`type.${v}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label={t("field_parent")} error={errors.parent_institution}>
            {(a) => (
              <Select value={form.parent} onValueChange={(v) => set("parent", v)}>
                <SelectTrigger {...a} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("parent_none")}</SelectItem>
                  {parents.map((i) => (
                    <SelectItem key={i.id} value={String(i.id)}>
                      {i.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field label={t("field_phone")} error={errors.phone}>
            {(a) => <Input {...a} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
          </Field>
          <Field label={t("field_email")} error={errors.email}>
            {(a) => <Input {...a} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />}
          </Field>
          <Field label={t("field_website")} error={errors.website_url} className="sm:col-span-2">
            {(a) => <Input {...a} type="url" inputMode="url" placeholder="https://" value={form.website_url} onChange={(e) => set("website_url", e.target.value)} />}
          </Field>
          <Field label={t("field_address")} error={errors.address} className="sm:col-span-2">
            {(a) => <Textarea {...a} rows={2} value={form.address} onChange={(e) => set("address", e.target.value)} />}
          </Field>
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
            <div>
              <Label htmlFor="inst-active">{tCommon("active")}</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("active_hint")}</p>
            </div>
            <Switch id="inst-active" checked={form.is_active} onCheckedChange={(v) => set("is_active", v)} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="institution-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {institution ? tCommon("save_changes") : t("create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
