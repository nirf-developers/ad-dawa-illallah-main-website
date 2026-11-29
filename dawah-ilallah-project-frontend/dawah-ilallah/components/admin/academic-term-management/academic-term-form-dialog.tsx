"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import type { AcademicTerm } from "@/lib/api/academic-terms";
import { apiClient } from "@/lib/api-client";
import { useSaveTerm } from "@/lib/queries/academics";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, fieldAria } from "@/components/academics-admin/list-parts";
import { apiErrorMessage, apiFieldErrors } from "@/components/academics-admin/utils";

type Form = { institution: string; name: string; start_date: string; end_date: string; is_current: boolean };
const empty: Form = { institution: "", name: "", start_date: "", end_date: "", is_current: false };

export function AcademicTermFormDialog({
  open,
  onOpenChange,
  term,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  term: AcademicTerm | null;
}) {
  const t = useTranslations("academicsAdmin");
  const user = useAuthStore((s) => s.user);
  const save = useSaveTerm();
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [institutions, setInstitutions] = useState<{ id: number; name: string }[]>([]);
  const chooseInstitution = !!user?.is_nirf_staff && !user.is_super_admin;

  useEffect(() => {
    if (!open) return;
    setForm(term ? { institution: String(term.institution), name: term.name, start_date: term.start_date, end_date: term.end_date, is_current: term.is_current } : empty);
    setErrors({});
    if (chooseInstitution) {
      apiClient.get<{ id: number; name: string }[]>("/institutions/institutions/academic-options/")
        .then(({ data }) => setInstitutions(data))
        .catch(() => setInstitutions([]));
    }
  }, [open, term, chooseInstitution]);

  const validate = (): boolean => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (chooseInstitution && !form.institution) e.institution = t("validation.required");
    if (!form.name.trim()) e.name = t("validation.required");
    if (!form.start_date) e.start_date = t("validation.required");
    if (!form.end_date) e.end_date = t("validation.required");
    if (form.start_date && form.end_date && form.end_date <= form.start_date) e.end_date = t("validation.end_after_start");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    try {
      await save.mutateAsync({
        id: term?.id,
        payload: {
          name: form.name.trim(),
          start_date: form.start_date,
          end_date: form.end_date,
          is_current: form.is_current,
          // The server sets the institution for institution staff; platform admins keep the term's own.
          institution: chooseInstitution ? Number(form.institution) : term?.institution ?? user?.institution ?? 1,
        },
      });
      toast.success(term ? t("terms.toast_updated") : t("terms.toast_created"));
      onOpenChange(false);
    } catch (err) {
      setErrors(apiFieldErrors(err) as typeof errors);
      toast.error(apiErrorMessage(err, t("terms.error_save")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{term ? t("terms.edit_title") : t("terms.create_title")}</DialogTitle>
            <DialogDescription>{t("common.required_hint")}</DialogDescription>
          </DialogHeader>

          {chooseInstitution && (
            <Field id="term-institution" label={t("courses.field_institution")} required error={errors.institution}>
              <Select value={form.institution} onValueChange={(value) => setForm({ ...form, institution: value })}>
                <SelectTrigger id="term-institution" className="w-full" aria-invalid={!!errors.institution}>
                  <SelectValue placeholder={t("courses.field_institution_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  {institutions.map((institution) => <SelectItem key={institution.id} value={String(institution.id)}>{institution.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field id="term-name" label={t("terms.field_name")} required error={errors.name}>
            <Input
              {...fieldAria("term-name", errors.name)}
              placeholder={t("terms.field_name_placeholder")}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              autoFocus
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="term-start" label={t("common.start_date")} required error={errors.start_date}>
              <Input
                {...fieldAria("term-start", errors.start_date)}
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </Field>
            <Field id="term-end" label={t("common.end_date")} required error={errors.end_date}>
              <Input
                {...fieldAria("term-end", errors.end_date)}
                type="date"
                min={form.start_date || undefined}
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </Field>
          </div>

          <label className="flex items-start gap-3 rounded-md border p-3">
            <Checkbox
              checked={form.is_current}
              onCheckedChange={(v) => setForm({ ...form, is_current: !!v })}
              className="mt-0.5"
            />
            <span>
              <span className="block text-sm font-medium">{t("terms.field_current")}</span>
              <span className="block text-xs text-muted-foreground">{t("terms.field_current_hint")}</span>
            </span>
          </label>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {term ? t("common.save_changes") : t("terms.create_submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
