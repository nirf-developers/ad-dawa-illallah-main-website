"use client";

import { useId, useRef, useState } from "react";
import { Loader2, Paperclip, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  PAYMENT_METHODS,
  apiErrorMessage,
  uploadPaymentProof,
  type EnrollmentRequest,
  type PaymentInstruction,
  type PaymentMethod,
} from "@/lib/api/catalog";
import { useSubmitPayment } from "@/lib/queries/catalog";
import { fieldErrors } from "./errors";
import { fromLocalInput } from "./format";
import { PaymentInstructionsPanel } from "./payment-instructions-panel";

const MAX_PROOF_BYTES = 5 * 1024 * 1024;

function remaining(request: EnrollmentRequest) {
  const left = Number(request.amount_due) - Number(request.amount_paid);
  return left > 0 ? left : 0;
}

/**
 * Student side of a manual payment: shows the accounts to pay into for the
 * chosen method, then collects the transaction reference (and optional proof).
 */
export function PaymentForm({
  request,
  instructions,
  onSubmitted,
}: {
  request: EnrollmentRequest;
  instructions: PaymentInstruction[];
  onSubmitted?: () => void;
}) {
  const t = useTranslations("catalog.payment_form");
  const tm = useTranslations("catalog.methods");
  const uid = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const submit = useSubmitPayment();

  const firstMethod = (instructions[0]?.method ?? "bkash") as PaymentMethod;
  const [method, setMethod] = useState<PaymentMethod>(firstMethod);
  const [amount, setAmount] = useState(String(remaining(request) || ""));
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const needsReference = method !== "cash";

  function pickFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_PROOF_BYTES) {
      toast.error(t("proof_too_large"));
      return;
    }
    setProof(file);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!(Number(amount) > 0)) next.amount = t("amount_required");
    if (needsReference && !reference.trim()) next.reference = t("reference_required");
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      const proofId = proof ? await uploadPaymentProof(proof) : null;
      await submit.mutateAsync({
        id: request.id,
        body: {
          method,
          amount: Number(amount).toFixed(2),
          reference: reference.trim(),
          payer_phone: phone.trim(),
          paid_at: fromLocalInput(paidAt),
          note: note.trim(),
          proof: proofId,
        },
      });
      toast.success(t("submitted"));
      onSubmitted?.();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(apiErrorMessage(err, t("submit_failed")));
    } finally {
      setBusy(false);
    }
  }

  const err = (k: string) =>
    errors[k] ? (
      <p id={`${uid}-${k}-err`} role="alert" className="mt-1 text-xs text-destructive">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `${uid}-${k}-err` : undefined });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="space-y-2">
        <Label htmlFor={`${uid}-method`}>{t("method")}</Label>
        <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
          <SelectTrigger id={`${uid}-method`} className="w-full sm:w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_METHODS.map((m) => (
              <SelectItem key={m} value={m}>{tm(m)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">{t("send_to")}</p>
        <PaymentInstructionsPanel instructions={instructions} method={method} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${uid}-amount`}>{t("amount")}</Label>
          <Input
            id={`${uid}-amount`}
            inputMode="decimal"
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1.5 tabular-nums"
            {...aria("amount")}
          />
          {err("amount")}
        </div>
        <div>
          <Label htmlFor={`${uid}-reference`}>
            {needsReference ? t("reference") : t("reference_optional")}
          </Label>
          <Input
            id={`${uid}-reference`}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder={t("reference_placeholder")}
            autoComplete="off"
            className="mt-1.5"
            {...aria("reference")}
          />
          {err("reference")}
        </div>
        <div>
          <Label htmlFor={`${uid}-phone`}>{t("payer_phone")}</Label>
          <Input
            id={`${uid}-phone`}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="mt-1.5"
            {...aria("payer_phone")}
          />
          {err("payer_phone")}
        </div>
        <div>
          <Label htmlFor={`${uid}-paid`}>{t("paid_at")}</Label>
          <Input
            id={`${uid}-paid`}
            type="datetime-local"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            className="mt-1.5"
            {...aria("paid_at")}
          />
          {err("paid_at")}
        </div>
      </div>

      <div>
        <Label htmlFor={`${uid}-note`}>{t("note")}</Label>
        <Textarea id={`${uid}-note`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5" />
      </div>

      <div>
        <Label htmlFor={`${uid}-proof`}>{t("proof")}</Label>
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            id={`${uid}-proof`}
            type="file"
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <Paperclip className="size-4" aria-hidden />
            {proof ? t("change_file") : t("attach_file")}
          </Button>
          {proof ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs">
              <span className="max-w-48 truncate">{proof.name}</span>
              <button
                type="button"
                className="rounded-full p-0.5 hover:bg-background"
                aria-label={t("remove_file")}
                onClick={() => {
                  setProof(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">{t("proof_hint")}</span>
          )}
        </div>
        {err("proof")}
      </div>

      <Button type="submit" disabled={busy} className="w-full sm:w-auto">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {t("submit")}
      </Button>
    </form>
  );
}
