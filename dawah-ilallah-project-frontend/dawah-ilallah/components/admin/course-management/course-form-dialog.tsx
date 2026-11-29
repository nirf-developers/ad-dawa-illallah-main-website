"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import type { Course } from "@/lib/api/courses";
import { apiClient } from "@/lib/api-client";
import { useSaveCourse } from "@/lib/queries/academics";
import { useAuthStore } from "@/store/auth-store";
import { useInstitutionStore } from "@/store/institution-store";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CloudinaryUpload } from "@/components/ui/cloudinary-upload";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/academics-admin/list-parts";
import { apiErrorMessage, apiFieldErrors } from "@/components/academics-admin/utils";

type Form = {
  institution: string;
  code: string;
  title: string;
  description: string;
  level: string;
  category: string;
  credit_hours: string;
  default_duration_weeks: string;
  is_active: boolean;
  is_published: boolean;
  order: string;
  thumbnail_url: string;
  syllabus: string;
  outline: string;
  roadmap: string;
  payment_details: string;
  class_routine_text: string;
};

const empty: Form = {
  institution: "",
  code: "",
  title: "",
  description: "",
  level: "Beginner",
  category: "",
  credit_hours: "",
  default_duration_weeks: "",
  is_active: true,
  is_published: false,
  order: "0",
  thumbnail_url: "",
  syllabus: "",
  outline: "",
  roadmap: "",
  payment_details: "",
  class_routine_text: "",
};

function fromCourse(c: Course): Form {
  return {
    institution: String(c.institution),
    code: c.code,
    title: c.title,
    description: c.description || "",
    level: c.level || "Beginner",
    category: c.category || "",
    credit_hours: String(c.credit_hours ?? ""),
    default_duration_weeks: String(c.default_duration_weeks ?? ""),
    is_active: c.is_active,
    is_published: c.is_published || false,
    order: String(c.order || 0),
    thumbnail_url: c.thumbnail_url || "",
    syllabus: c.syllabus || "",
    outline: c.outline || "",
    roadmap: c.roadmap || "",
    payment_details: c.payment_details || "",
    class_routine_text: c.class_routine_text || "",
  };
}

export function CourseFormDialog({
  open,
  onOpenChange,
  course,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: Course | null;
}) {
  const t = useTranslations("academicsAdmin.courses");
  const tc = useTranslations("academicsAdmin.common");
  const tv = useTranslations("academicsAdmin.validation");
  const user = useAuthStore((s) => s.user);
  const { institutionOptions, fetchInstitutionOptions, isOptionsLoading } = useInstitutionStore();
  const save = useSaveCourse();
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const needsInstitution = !!(user?.is_super_admin || user?.is_nirf_staff);
  const [academicInstitutions, setAcademicInstitutions] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    if (user?.is_nirf_staff && !user.is_super_admin) {
      apiClient.get<{ id: number; name: string }[]>("/institutions/institutions/academic-options/")
        .then(({ data }) => setAcademicInstitutions(data))
        .catch(() => setAcademicInstitutions([]));
    } else if (needsInstitution) fetchInstitutionOptions();
    setForm(course ? fromCourse(course) : { ...empty, institution: user?.institution ? String(user.institution) : "" });
    setErrors({});
  }, [open, course, needsInstitution, fetchInstitutionOptions, user?.institution, user?.is_nirf_staff, user?.is_super_admin]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const e: Partial<Record<keyof Form, string>> = {};
    if (needsInstitution && !form.institution) e.institution = tv("required");
    if (!form.code.trim()) e.code = tv("required");
    if (!form.title.trim()) e.title = tv("required");
    if (!form.credit_hours || isNaN(Number(form.credit_hours))) e.credit_hours = tv("positive");
    if (!form.default_duration_weeks || isNaN(Number(form.default_duration_weeks))) e.default_duration_weeks = tv("positive");
    if (isNaN(Number(form.order))) e.order = tv("positive");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    try {
      await save.mutateAsync({
        id: course?.id,
        payload: {
          institution: Number(form.institution) || user?.institution || (user?.is_nirf_staff ? 0 : 1),
          code: form.code.trim().toUpperCase(),
          title: form.title.trim(),
          description: form.description,
          level: form.level,
          category: form.category,
          credit_hours: Number(form.credit_hours),
          default_duration_weeks: Number(form.default_duration_weeks),
          is_active: form.is_active,
          is_published: form.is_published,
          order: Number(form.order) || 0,
          thumbnail_url: form.thumbnail_url || undefined,
          syllabus: form.syllabus || undefined,
          outline: form.outline || undefined,
          roadmap: form.roadmap || undefined,
          payment_details: form.payment_details || undefined,
          class_routine_text: form.class_routine_text || undefined,
        },
      });
      toast.success(course ? t("toast_updated") : t("toast_created"));
      onOpenChange(false);
    } catch (err) {
      setErrors(apiFieldErrors(err) as typeof errors);
      toast.error(apiErrorMessage(err, t("error_save")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{course ? t("edit_title") : t("create_title")}</DialogTitle>
            <DialogDescription>{tc("required_hint")}</DialogDescription>
          </DialogHeader>

          <CloudinaryUpload
            value={form.thumbnail_url}
            onChange={(url) => set("thumbnail_url", url)}
            label={t("field_thumbnail")}
            purpose="course_thumbnail"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            {needsInstitution ? (
              <Field id="course-institution" label={t("field_institution")} required error={errors.institution}>
                <Select value={form.institution} onValueChange={(v) => set("institution", v)}>
                  <SelectTrigger id="course-institution" className="w-full" aria-invalid={!!errors.institution}>
                    <SelectValue placeholder={isOptionsLoading ? tc("loading") : t("field_institution_placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {(user?.is_nirf_staff && !user.is_super_admin ? academicInstitutions : institutionOptions)?.map((inst) => (
                      <SelectItem key={inst.id} value={String(inst.id)}>
                        {inst.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            <Field id="course-code" label={t("field_code")} required error={errors.code}>
              <Input
                {...fieldAria("course-code", errors.code)}
                value={form.code}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                placeholder={t("field_code_placeholder")}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="course-title" label={t("field_title")} required error={errors.title} className="sm:col-span-2">
              <Input {...fieldAria("course-title", errors.title)} value={form.title} onChange={(e) => set("title", e.target.value)} />
            </Field>
            <Field id="course-order" label={t("field_order")} error={errors.order} hint={t("field_order_hint")}>
              <Input {...fieldAria("course-order", errors.order)} type="number" value={form.order} onChange={(e) => set("order", e.target.value)} />
            </Field>
          </div>

          <Field id="course-description" label={t("field_description")}>
            <Textarea id="course-description" rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="course-category" label={t("field_category")}>
              <Input id="course-category" value={form.category} onChange={(e) => set("category", e.target.value)} placeholder={t("field_category_placeholder")} />
            </Field>
            <Field id="course-level" label={t("col_level")}>
              <Select value={form.level} onValueChange={(v) => set("level", v)}>
                <SelectTrigger id="course-level" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Beginner">{t("level_beginner")}</SelectItem>
                  <SelectItem value="Intermediate">{t("level_intermediate")}</SelectItem>
                  <SelectItem value="Advanced">{t("level_advanced")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field id="course-credits" label={t("field_credits")} required error={errors.credit_hours}>
              <Input {...fieldAria("course-credits", errors.credit_hours)} type="number" step="0.5" min="0" value={form.credit_hours} onChange={(e) => set("credit_hours", e.target.value)} />
            </Field>
            <Field id="course-weeks" label={t("field_weeks")} required error={errors.default_duration_weeks}>
              <Input {...fieldAria("course-weeks", errors.default_duration_weeks)} type="number" min="1" value={form.default_duration_weeks} onChange={(e) => set("default_duration_weeks", e.target.value)} />
            </Field>
          </div>

          <fieldset className="space-y-4 border-t pt-4">
            <legend className="text-sm font-semibold">{t("public_section")}</legend>
            <p className="-mt-2 text-xs text-muted-foreground">{t("public_section_hint")}</p>
            <Field id="course-syllabus" label={t("field_syllabus")}>
              <Textarea id="course-syllabus" rows={3} value={form.syllabus} onChange={(e) => set("syllabus", e.target.value)} />
            </Field>
            <Field id="course-outline" label={t("field_outline")}>
              <Textarea id="course-outline" rows={3} value={form.outline} onChange={(e) => set("outline", e.target.value)} />
            </Field>
            <Field id="course-roadmap" label={t("field_roadmap")}>
              <Textarea id="course-roadmap" rows={3} value={form.roadmap} onChange={(e) => set("roadmap", e.target.value)} />
            </Field>
            <Field id="course-routine" label={t("field_routine")}>
              <Textarea id="course-routine" rows={2} value={form.class_routine_text} onChange={(e) => set("class_routine_text", e.target.value)} placeholder={t("field_routine_placeholder")} />
            </Field>
            <Field id="course-payment" label={t("field_payment")} hint={t("field_payment_hint")}>
              <Textarea id="course-payment" rows={2} value={form.payment_details} onChange={(e) => set("payment_details", e.target.value)} />
            </Field>
          </fieldset>

          <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
            <label className="flex items-start gap-3 rounded-md border p-3">
              <Checkbox checked={form.is_active} onCheckedChange={(v) => set("is_active", !!v)} className="mt-0.5" />
              <span>
                <span className="block text-sm font-medium">{t("field_active")}</span>
                <span className="block text-xs text-muted-foreground">{t("field_active_hint")}</span>
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-md border p-3">
              <Checkbox checked={form.is_published} onCheckedChange={(v) => set("is_published", !!v)} className="mt-0.5" />
              <span>
                <span className="block text-sm font-medium">{t("field_published")}</span>
                <span className="block text-xs text-muted-foreground">{t("field_published_hint")}</span>
              </span>
            </label>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {course ? tc("save_changes") : t("create_submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
