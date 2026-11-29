"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import type { Announcement, AnnouncementTargets } from "@/lib/api/engagement";
import { useCreateAnnouncement, useUpdateAnnouncement } from "@/lib/queries/engagement";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useActionError } from "./shared";

const INSTITUTION = "__institution__";

/** ISO string -> value for <input type="datetime-local"> in local time. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AnnouncementComposer({
  open,
  onOpenChange,
  targets,
  editing,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targets: AnnouncementTargets;
  editing: Announcement | null;
}) {
  // Re-mount the form for each open so its state starts fresh.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        {open && <ComposerForm onClose={() => onOpenChange(false)} targets={targets} editing={editing} />}
      </DialogContent>
    </Dialog>
  );
}

function ComposerForm({
  onClose,
  targets,
  editing,
}: {
  onClose: () => void;
  targets: AnnouncementTargets;
  editing: Announcement | null;
}) {
  const t = useTranslations("engagement.announcements");
  const tc = useTranslations("engagement.common");
  const onError = useActionError();
  const create = useCreateAnnouncement();
  const update = useUpdateAnnouncement();

  const defaultTarget = editing
    ? editing.course_offering
      ? String(editing.course_offering)
      : INSTITUTION
    : targets.institution
      ? INSTITUTION
      : targets.offerings[0]
        ? String(targets.offerings[0].id)
        : INSTITUTION;

  const [title, setTitle] = useState(editing?.title ?? "");
  const [body, setBody] = useState(editing?.body ?? "");
  const [target, setTarget] = useState(defaultTarget);
  const [pinned, setPinned] = useState(editing?.pinned ?? false);
  const [sendEmail, setSendEmail] = useState(editing?.send_email ?? false);
  const alreadyLive = !!editing && editing.is_published;
  const [schedule, setSchedule] = useState(!!editing && !editing.is_published);
  const [publishAt, setPublishAt] = useState(editing && !editing.is_published ? toLocalInput(editing.publish_at) : "");
  const [errors, setErrors] = useState<{ title?: string; body?: string; date?: string }>({});

  const pending = create.isPending || update.isPending;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!title.trim()) next.title = t("form.title_required");
    if (!body.trim()) next.body = t("form.body_required");
    if (schedule && !alreadyLive && !publishAt) next.date = t("form.date_required");
    setErrors(next);
    if (Object.keys(next).length) return;

    const input = {
      title: title.trim(),
      body: body.trim(),
      course_offering: target === INSTITUTION ? null : Number(target),
      pinned,
      send_email: sendEmail,
      ...(!alreadyLive && schedule && publishAt ? { publish_at: new Date(publishAt).toISOString() } : {}),
    };
    const done = (msg: string) => {
      toast.success(msg);
      onClose();
    };
    if (editing) {
      update.mutate({ id: editing.id, input }, { onSuccess: () => done(t("saved")), onError });
    } else {
      create.mutate(input, {
        onSuccess: () => done(schedule ? t("created_scheduled") : t("created")),
        onError,
      });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{editing ? t("edit") : t("new")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor="ann-title">{t("form.title_label")}</Label>
        <Input
          id="ann-title"
          value={title}
          maxLength={200}
          placeholder={t("form.title_placeholder")}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "ann-title-err" : undefined}
          onChange={(e) => setTitle(e.target.value)}
        />
        {errors.title && (
          <p id="ann-title-err" className="text-xs text-destructive">
            {errors.title}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ann-body">{t("form.body_label")}</Label>
        <Textarea
          id="ann-body"
          rows={6}
          value={body}
          placeholder={t("form.body_placeholder")}
          aria-invalid={!!errors.body}
          aria-describedby={errors.body ? "ann-body-err" : undefined}
          onChange={(e) => setBody(e.target.value)}
        />
        {errors.body && (
          <p id="ann-body-err" className="text-xs text-destructive">
            {errors.body}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="ann-target">{t("form.target_label")}</Label>
        <Select value={target} onValueChange={setTarget}>
          <SelectTrigger id="ann-target" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {targets.institution && <SelectItem value={INSTITUTION}>{t("form.target_institution")}</SelectItem>}
            {targets.offerings.map((o) => (
              <SelectItem key={o.id} value={String(o.id)}>
                {o.label}
                {o.term ? ` · ${o.term}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!alreadyLive && (
        <div className="space-y-3 rounded-lg border p-3">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="ann-schedule" className="text-sm font-medium">
              {t("form.publish_later")}
            </Label>
            <Switch id="ann-schedule" checked={schedule} onCheckedChange={setSchedule} />
          </div>
          {schedule && (
            <div className="space-y-1.5">
              <Label htmlFor="ann-date">{t("form.publish_at_label")}</Label>
              <Input
                id="ann-date"
                type="datetime-local"
                value={publishAt}
                aria-invalid={!!errors.date}
                onChange={(e) => setPublishAt(e.target.value)}
              />
              {errors.date && <p className="text-xs text-destructive">{errors.date}</p>}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Label htmlFor="ann-pin" className="text-sm font-medium">
              {t("form.pin_label")}
            </Label>
            <p className="text-xs text-muted-foreground">{t("form.pin_hint")}</p>
          </div>
          <Switch id="ann-pin" checked={pinned} onCheckedChange={setPinned} />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <Label htmlFor="ann-email" className="text-sm font-medium">
              {t("form.email_label")}
            </Label>
            <p className="text-xs text-muted-foreground">{t("form.email_hint")}</p>
          </div>
          <Switch id="ann-email" checked={sendEmail} onCheckedChange={setSendEmail} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc("saving") : editing ? tc("save") : schedule ? t("form.submit_schedule") : t("form.submit_publish")}
        </Button>
      </DialogFooter>
    </form>
  );
}
