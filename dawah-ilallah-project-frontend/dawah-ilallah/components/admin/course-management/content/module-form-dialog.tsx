"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import type { CourseModule } from "@/lib/api/course-modules";
import { useCourseContentStore } from "@/store/course-content-store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, fieldAria } from "@/components/academics-admin/list-parts";
import { apiErrorMessage } from "@/components/academics-admin/utils";

export function ModuleFormDialog({
  open,
  onOpenChange,
  courseId,
  moduleToEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: number;
  moduleToEdit?: CourseModule | null;
}) {
  const t = useTranslations("academicsAdmin.content");
  const tc = useTranslations("academicsAdmin.common");
  const tv = useTranslations("academicsAdmin.validation");
  const addModule = useCourseContentStore((s) => s.addModule);
  const editModule = useCourseContentStore((s) => s.editModule);
  const modules = useCourseContentStore((s) => s.modules);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(moduleToEdit?.title ?? "");
    setDescription(moduleToEdit?.description ?? "");
    setTitleError("");
  }, [open, moduleToEdit]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!title.trim()) {
      setTitleError(tv("required"));
      return;
    }
    setSaving(true);
    try {
      if (moduleToEdit) {
        await editModule(moduleToEdit.id, { title: title.trim(), description, order: moduleToEdit.order });
      } else {
        // (course, order) is unique: append after the highest existing order.
        const nextOrder = (modules ?? []).reduce((max, m) => Math.max(max, m.order + 1), 0);
        await addModule({ title: title.trim(), description, order: nextOrder, course: courseId });
      }
      toast.success(moduleToEdit ? t("toast_module_updated") : t("toast_module_created"));
      onOpenChange(false);
    } catch (err) {
      toast.error(apiErrorMessage(err, t("error_save")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>{moduleToEdit ? t("edit_module") : t("new_module")}</DialogTitle>
            <DialogDescription>{moduleToEdit ? t("edit_module_hint") : t("new_module_hint")}</DialogDescription>
          </DialogHeader>
          <Field id="module-title" label={t("module_title")} required error={titleError}>
            <Input
              {...fieldAria("module-title", titleError)}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("module_title_placeholder")}
              autoFocus
            />
          </Field>
          <Field id="module-description" label={t("module_description")} hint={t("optional")}>
            <Textarea
              id="module-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("module_description_placeholder")}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {moduleToEdit ? tc("save_changes") : t("create_module")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
