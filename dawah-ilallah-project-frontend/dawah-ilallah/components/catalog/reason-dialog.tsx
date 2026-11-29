"use client";

import { useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Collects a reason (required for rejections, optional for approvals) before a staff decision. */
export function ReasonDialog({
  open,
  title,
  description,
  confirmLabel,
  required = false,
  destructive = false,
  busy = false,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  required?: boolean;
  destructive?: boolean;
  busy?: boolean;
  onSubmit: (reason: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations("catalog.reason");
  const uid = useId();
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setTouched(false);
    }
  }, [open]);

  const invalid = required && !reason.trim();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (invalid) return;
            void onSubmit(reason.trim());
          }}
          className="space-y-4"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <div>
            <Label htmlFor={uid}>{required ? t("label_required") : t("label_optional")}</Label>
            <Textarea
              id={uid}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1.5"
              aria-invalid={touched && invalid ? true : undefined}
              aria-describedby={touched && invalid ? `${uid}-err` : undefined}
              autoFocus
            />
            {touched && invalid ? (
              <p id={`${uid}-err`} role="alert" className="mt-1 text-xs text-destructive">{t("required_error")}</p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">{t("visible_to_student")}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>{t("cancel")}</Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
