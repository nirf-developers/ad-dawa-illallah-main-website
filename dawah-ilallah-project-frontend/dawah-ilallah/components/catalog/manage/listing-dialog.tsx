"use client";

import { useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiErrorMessage, type CourseOption, type ManageListing } from "@/lib/api/catalog";
import { useCourseOptions, useSaveListing } from "@/lib/queries/catalog";
import { fieldErrors } from "../errors";
import { slugify } from "../format";
import { Field, numOrNull, StringListEditor, SwitchRow } from "./shared";

type Form = {
  course: string;
  slug: string;
  headline: string;
  summary: string;
  thumbnail_url: string;
  duration_text: string;
  language: string;
  price: string;
  sale_price: string;
  is_free: boolean;
  is_published: boolean;
  enrollment_open: boolean;
  requires_approval: boolean;
  featured: boolean;
  order: string;
  offerings: number[];
  outcomes: string[];
  requirements: string[];
};

function toForm(l: ManageListing | null): Form {
  return {
    course: l ? String(l.course) : "",
    slug: l?.slug ?? "",
    headline: l?.headline ?? "",
    summary: l?.summary ?? "",
    thumbnail_url: l?.thumbnail_url ?? "",
    duration_text: l?.duration_text ?? "",
    language: l?.language ?? "",
    price: l?.price ?? "0",
    sale_price: l?.sale_price ?? "",
    is_free: l?.is_free ?? false,
    is_published: l?.is_published ?? false,
    enrollment_open: l?.enrollment_open ?? true,
    requires_approval: l?.requires_approval ?? true,
    featured: l?.featured ?? false,
    order: String(l?.order ?? 0),
    offerings: l?.offerings ?? [],
    outcomes: l?.outcomes ?? [],
    requirements: l?.requirements ?? [],
  };
}

export function ListingDialog({
  open,
  onOpenChange,
  listing,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  listing: ManageListing | null;
}) {
  const t = useTranslations("catalog.manage.listings");
  const tm = useTranslations("catalog.manage");
  const options = useCourseOptions(open);
  const save = useSaveListing();
  const [form, setForm] = useState<Form>(() => toForm(listing));
  const [slugTouched, setSlugTouched] = useState(Boolean(listing));
  const [errors, setErrors] = useState<Record<string, string>>({});


  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  // Unlisted courses (plus the one being edited) are selectable.
  const courses = useMemo(
    () => (options.data ?? []).filter((c) => c.listing === null || c.listing === listing?.id),
    [options.data, listing?.id],
  );
  const selected: CourseOption | undefined = (options.data ?? []).find((c) => String(c.id) === form.course);

  const onCourse = (id: string) => {
    const c = (options.data ?? []).find((o) => String(o.id) === id);
    setForm((f) => ({
      ...f,
      course: id,
      offerings: [],
      slug: slugTouched || !c ? f.slug : slugify(c.title || c.code),
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    if (!form.course) {
      setErrors({ course: t("course_required") });
      return;
    }
    try {
      await save.mutateAsync({
        id: listing?.id,
        course: Number(form.course),
        slug: form.slug.trim(),
        headline: form.headline.trim(),
        summary: form.summary.trim(),
        thumbnail_url: form.thumbnail_url.trim(),
        duration_text: form.duration_text.trim(),
        language: form.language.trim(),
        price: form.is_free ? "0" : form.price.trim() || "0",
        sale_price: form.is_free ? null : numOrNull(form.sale_price),
        is_free: form.is_free,
        is_published: form.is_published,
        enrollment_open: form.enrollment_open,
        requires_approval: form.requires_approval,
        featured: form.featured,
        order: Number(form.order) || 0,
        offerings: form.offerings,
        outcomes: form.outcomes,
        requirements: form.requirements,
      });
      toast.success(listing ? t("updated") : t("created"));
      onOpenChange(false);
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      toast.error(apiErrorMessage(err, tm("save_failed")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{listing ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{t("dialog_description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-5" noValidate>
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id="l-course" label={t("course")} error={errors.course}>
                <Select value={form.course} onValueChange={onCourse} disabled={options.isLoading}>
                  <SelectTrigger id="l-course" className="w-full" aria-invalid={Boolean(errors.course)}>
                    <SelectValue placeholder={options.isLoading ? tm("loading") : t("course_placeholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.length === 0 ? (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">{t("no_courses")}</div>
                    ) : (
                      courses.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.code} · {c.title}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <Field id="l-slug" label={t("slug")} error={errors.slug} hint={t("slug_hint")}>
              <Input
                id="l-slug"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", slugify(e.target.value));
                }}
                aria-invalid={Boolean(errors.slug)}
              />
            </Field>
            <Field id="l-order" label={t("order")} error={errors.order}>
              <Input id="l-order" type="number" inputMode="numeric" value={form.order} onChange={(e) => set("order", e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="l-headline" label={t("headline")} error={errors.headline}>
                <Input id="l-headline" value={form.headline} maxLength={255} onChange={(e) => set("headline", e.target.value)} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field id="l-summary" label={t("summary")} error={errors.summary} hint={t("summary_hint")}>
                <Textarea id="l-summary" rows={3} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
              </Field>
            </div>
            <Field id="l-duration" label={t("duration")} error={errors.duration_text}>
              <Input id="l-duration" value={form.duration_text} onChange={(e) => set("duration_text", e.target.value)} />
            </Field>
            <Field id="l-language" label={t("language")} error={errors.language}>
              <Input id="l-language" value={form.language} onChange={(e) => set("language", e.target.value)} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="l-thumb" label={t("thumbnail")} error={errors.thumbnail_url}>
                <Input id="l-thumb" type="url" value={form.thumbnail_url} onChange={(e) => set("thumbnail_url", e.target.value)} />
              </Field>
            </div>
          </section>

          <section className="grid gap-3">
            <h3 className="text-sm font-semibold">{t("pricing")}</h3>
            <SwitchRow id="l-free" label={t("is_free")} hint={t("is_free_hint")} checked={form.is_free} onChange={(v) => set("is_free", v)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="l-price" label={t("price")} error={errors.price}>
                <Input
                  id="l-price"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={form.is_free ? "0" : form.price}
                  disabled={form.is_free}
                  onChange={(e) => set("price", e.target.value)}
                  aria-invalid={Boolean(errors.price)}
                />
              </Field>
              <Field id="l-sale" label={t("sale_price")} error={errors.sale_price} hint={t("sale_price_hint")}>
                <Input
                  id="l-sale"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  className="tabular-nums"
                  value={form.is_free ? "" : form.sale_price}
                  disabled={form.is_free}
                  onChange={(e) => set("sale_price", e.target.value)}
                  aria-invalid={Boolean(errors.sale_price)}
                />
              </Field>
            </div>
          </section>

          <section className="grid gap-3">
            <h3 className="text-sm font-semibold">{t("enrollment")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <SwitchRow id="l-pub" label={t("is_published")} hint={t("is_published_hint")} checked={form.is_published} onChange={(v) => set("is_published", v)} />
              <SwitchRow id="l-open" label={t("enrollment_open")} checked={form.enrollment_open} onChange={(v) => set("enrollment_open", v)} />
              <SwitchRow id="l-appr" label={t("requires_approval")} hint={t("requires_approval_hint")} checked={form.requires_approval} onChange={(v) => set("requires_approval", v)} />
              <SwitchRow id="l-feat" label={t("featured")} checked={form.featured} onChange={(v) => set("featured", v)} />
            </div>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium">{t("offerings")}</legend>
              {!selected ? (
                <p className="text-xs text-muted-foreground">{t("offerings_pick_course")}</p>
              ) : selected.offerings.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("offerings_none")}</p>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">{t("offerings_hint")}</p>
                  {selected.offerings.map((o) => {
                    const checked = form.offerings.includes(o.id);
                    return (
                      <label key={o.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) =>
                            set("offerings", v ? [...form.offerings, o.id] : form.offerings.filter((x) => x !== o.id))
                          }
                        />
                        <span className="flex-1">{o.label}</span>
                        <span className="text-xs text-muted-foreground">{o.status}</span>
                      </label>
                    );
                  })}
                </>
              )}
              {errors.offerings ? <p className="text-xs text-destructive">{errors.offerings}</p> : null}
            </fieldset>
          </section>

          <section className="grid gap-4">
            <StringListEditor id="l-outcomes" label={t("outcomes")} placeholder={t("outcomes_placeholder")} value={form.outcomes} onChange={(v) => set("outcomes", v)} error={errors.outcomes} />
            <StringListEditor id="l-reqs" label={t("requirements")} placeholder={t("requirements_placeholder")} value={form.requirements} onChange={(v) => set("requirements", v)} error={errors.requirements} />
          </section>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tm("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {tm("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
