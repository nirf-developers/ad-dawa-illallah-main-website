"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";

import type { CourseOffering, CourseMode, CourseOfferingStatus, Instructor } from "@/lib/api/course-offerings";
import type { User } from "@/lib/api/users";
import { useCourseOptions, useSaveOffering, useTermOptions } from "@/lib/queries/academics";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, fieldAria } from "@/components/academics-admin/list-parts";
import { UserAvatar, UserSearchList } from "@/components/academics-admin/user-search-list";
import { apiErrorMessage, apiFieldErrors } from "@/components/academics-admin/utils";

type Form = {
  course: string;
  academic_term: string;
  section_code: string;
  mode: CourseMode;
  max_students: string;
  start_date: string;
  end_date: string;
  status: CourseOfferingStatus;
};

const empty: Form = {
  course: "",
  academic_term: "",
  section_code: "A",
  mode: "offline",
  max_students: "30",
  start_date: "",
  end_date: "",
  status: "draft",
};

type Picked = { user: number; role: "primary" | "assistant" | "guest"; name: string; photo?: string | null };

export function CourseOfferingFormDialog({
  open,
  onOpenChange,
  offering,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offering: CourseOffering | null;
}) {
  const t = useTranslations("academicsAdmin.offerings");
  const tc = useTranslations("academicsAdmin.common");
  const tv = useTranslations("academicsAdmin.validation");
  const ts = useTranslations("academicsAdmin.offeringStatus");
  const user = useAuthStore((s) => s.user);
  const save = useSaveOffering();
  const courses = useCourseOptions(open);
  const terms = useTermOptions(open);
  const [form, setForm] = useState<Form>(empty);
  const [team, setTeam] = useState<Picked[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (offering) {
      setForm({
        course: String(offering.course),
        academic_term: String(offering.academic_term),
        section_code: offering.section_code,
        mode: offering.mode,
        max_students: String(offering.max_students),
        start_date: offering.start_date,
        end_date: offering.end_date,
        status: offering.status,
      });
      setTeam(
        (offering.instructors ?? []).map((i: Instructor) => ({
          user: i.user_id ?? i.user,
          role: i.role,
          name: i.name || i.user_details?.full_name || `#${i.user}`,
          photo: i.profile_picture || i.user_details?.profile_photo,
        }))
      );
    } else {
      setForm(empty);
      setTeam([]);
    }
  }, [open, offering]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const pickedIds = useMemo(() => new Set(team.map((p) => p.user)), [team]);

  // Choosing a term fills the dates the first time, so staff rarely type them.
  const onTermChange = (id: string) => {
    const term = terms.data?.find((x) => String(x.id) === id);
    setForm((f) => ({
      ...f,
      academic_term: id,
      start_date: f.start_date || term?.start_date || "",
      end_date: f.end_date || term?.end_date || "",
    }));
  };

  const addPerson = (u: User) =>
    setTeam((list) =>
      list.some((p) => p.user === u.id)
        ? list
        : [...list, { user: u.id, role: list.length === 0 ? "primary" : "assistant", name: u.full_name || u.username, photo: u.profile_photo }]
    );

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.course) e.course = tv("required");
    if (!form.academic_term) e.academic_term = tv("required");
    if (!form.section_code.trim()) e.section_code = tv("required");
    if (!form.max_students || Number(form.max_students) < 1) e.max_students = tv("positive");
    if (!form.start_date) e.start_date = tv("required");
    if (!form.end_date) e.end_date = tv("required");
    if (form.start_date && form.end_date && form.end_date < form.start_date) e.end_date = tv("end_after_start");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    try {
      await save.mutateAsync({
        id: offering?.id,
        payload: {
          institution: courses.data?.find((course) => String(course.id) === form.course)?.institution
            ?? offering?.institution ?? user?.institution ?? (user?.is_nirf_staff ? 0 : 1),
          course: Number(form.course),
          academic_term: Number(form.academic_term),
          section_code: form.section_code.trim(),
          mode: form.mode,
          max_students: Number(form.max_students),
          start_date: form.start_date,
          end_date: form.end_date,
          status: form.status,
          instructors: team.map((p) => ({ user: p.user, role: p.role })),
        },
      });
      toast.success(offering ? t("toast_updated") : t("toast_created"));
      onOpenChange(false);
    } catch (err) {
      setErrors(apiFieldErrors(err));
      toast.error(apiErrorMessage(err, t("error_save")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-5">
          <DialogHeader>
            <DialogTitle>{offering ? t("edit_title") : t("create_title")}</DialogTitle>
            <DialogDescription>{tc("required_hint")}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="off-course" label={t("field_course")} required error={errors.course}>
              <Select value={form.course} onValueChange={(v) => set("course", v)}>
                <SelectTrigger id="off-course" className="w-full" aria-invalid={!!errors.course}>
                  <SelectValue placeholder={courses.isPending ? tc("loading") : t("field_course_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  {courses.data?.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.code} · {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="off-term" label={t("field_term")} required error={errors.academic_term}>
              <Select value={form.academic_term} onValueChange={onTermChange}>
                <SelectTrigger id="off-term" className="w-full" aria-invalid={!!errors.academic_term}>
                  <SelectValue placeholder={terms.isPending ? tc("loading") : t("field_term_placeholder")} />
                </SelectTrigger>
                <SelectContent>
                  {terms.data?.map((x) => (
                    <SelectItem key={x.id} value={String(x.id)}>
                      {x.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="off-section" label={t("field_section")} required error={errors.section_code}>
              <Input {...fieldAria("off-section", errors.section_code)} value={form.section_code} onChange={(e) => set("section_code", e.target.value)} />
            </Field>
            <Field id="off-mode" label={t("field_mode")}>
              <Select value={form.mode} onValueChange={(v) => set("mode", v as CourseMode)}>
                <SelectTrigger id="off-mode" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">{t("mode_online")}</SelectItem>
                  <SelectItem value="offline">{t("mode_offline")}</SelectItem>
                  <SelectItem value="hybrid">{t("mode_hybrid")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field id="off-capacity" label={t("field_capacity")} required error={errors.max_students} hint={offering ? t("field_capacity_hint", { n: offering.current_enrollment ?? 0 }) : undefined}>
              <Input {...fieldAria("off-capacity", errors.max_students)} type="number" min={Math.max(1, offering?.current_enrollment ?? 1)} value={form.max_students} onChange={(e) => set("max_students", e.target.value)} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="off-start" label={tc("start_date")} required error={errors.start_date}>
              <Input {...fieldAria("off-start", errors.start_date)} type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />
            </Field>
            <Field id="off-end" label={tc("end_date")} required error={errors.end_date}>
              <Input {...fieldAria("off-end", errors.end_date)} type="date" min={form.start_date || undefined} value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />
            </Field>
            <Field id="off-status" label={tc("status")}>
              <Select value={form.status} onValueChange={(v) => set("status", v as CourseOfferingStatus)}>
                <SelectTrigger id="off-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["draft", "running", "completed", "cancelled"] as const).map((s) => (
                    <SelectItem key={s} value={s}>
                      {ts(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <fieldset className="space-y-3 border-t pt-4">
            <legend className="text-sm font-semibold">{t("instructors")}</legend>
            {errors.instructors ? (
              <p className="text-xs text-destructive" role="alert">
                {errors.instructors}
              </p>
            ) : null}
            {team.length > 0 ? (
              <ul className="divide-y rounded-md border">
                {team.map((p) => (
                  <li key={p.user} className="flex items-center gap-3 px-3 py-2">
                    <UserAvatar name={p.name} photo={p.photo} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}</span>
                    <Select
                      value={p.role}
                      onValueChange={(role) => setTeam((list) => list.map((x) => (x.user === p.user ? { ...x, role: role as Picked["role"] } : x)))}
                    >
                      <SelectTrigger size="sm" className="w-32" aria-label={t("instructor_role", { name: p.name })}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="primary">{t("role_primary")}</SelectItem>
                        <SelectItem value="assistant">{t("role_assistant")}</SelectItem>
                        <SelectItem value="guest">{t("role_guest")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button type="button" size="icon-sm" variant="ghost" aria-label={t("remove_instructor", { name: p.name })} onClick={() => setTeam((l) => l.filter((x) => x.user !== p.user))}>
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">{t("no_instructors")}</p>
            )}
            <UserSearchList label={t("find_instructor")} excludeIds={pickedIds} onPick={addPerson} />
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {offering ? tc("save_changes") : t("create_submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
