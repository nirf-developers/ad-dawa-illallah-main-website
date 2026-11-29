"use client";

import { useState } from "react";
import { Check, ExternalLink, Receipt, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiErrorMessage, paymentProofUrl, type EnrollmentRequest, type ManualPayment } from "@/lib/api/catalog";
import {
  useApproveRequest,
  useRejectPayment,
  useRejectRequest,
  useVerifyPayment,
} from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";
import { ReasonDialog } from "./reason-dialog";
import { ReceiptDialog } from "./receipt-dialog";
import { RequestStepper } from "./request-stepper";
import { StatusBadge } from "./status-badge";

type Reason = { kind: "approve" } | { kind: "reject" } | { kind: "reject_payment"; payment: ManualPayment };

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{value}</dd>
    </div>
  );
}

/** Side panel for one enrollment request: student, money, payments and the decision. */
export function RequestPanel({ request, onClose }: { request: EnrollmentRequest | null; onClose: () => void }) {
  const t = useTranslations("catalog.requests.panel");
  const tm = useTranslations("catalog.methods");
  const locale = useLocale();
  const [reason, setReason] = useState<Reason | null>(null);
  const [receiptId, setReceiptId] = useState<number | null>(null);
  const approve = useApproveRequest();
  const reject = useRejectRequest();
  const verify = useVerifyPayment();
  const rejectPayment = useRejectPayment();

  const busy = approve.isPending || reject.isPending || rejectPayment.isPending;
  const left = request ? Math.max(0, Number(request.amount_due) - Number(request.amount_paid)) : 0;

  async function onVerify(p: ManualPayment) {
    try {
      await verify.mutateAsync(p.id);
      toast.success(t("payment_verified"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("action_failed")));
    }
  }

  async function submitReason(text: string) {
    if (!request || !reason) return;
    try {
      if (reason.kind === "approve") {
        await approve.mutateAsync({ id: request.id, reason: text });
        toast.success(t("approved"));
      } else if (reason.kind === "reject") {
        await reject.mutateAsync({ id: request.id, reason: text });
        toast.success(t("rejected"));
      } else {
        await rejectPayment.mutateAsync({ id: reason.payment.id, reason: text });
        toast.success(t("payment_rejected"));
      }
      setReason(null);
    } catch (e) {
      toast.error(apiErrorMessage(e, t("action_failed")));
    }
  }

  const reasonCopy =
    reason?.kind === "approve"
      ? { title: t("approve_title"), confirm: t("approve"), required: false, destructive: false }
      : reason?.kind === "reject"
        ? { title: t("reject_title"), confirm: t("reject"), required: true, destructive: true }
        : { title: t("reject_payment_title"), confirm: t("reject_payment"), required: true, destructive: true };

  return (
    <>
      <Sheet open={request !== null} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {request ? (
            <>
              <SheetHeader className="text-start">
                <SheetTitle>{request.student_detail.full_name || request.student_detail.username}</SheetTitle>
                <SheetDescription>{request.course_title}</SheetDescription>
              </SheetHeader>

              <div className="space-y-6 px-4 pb-6">
                <div className="flex items-center gap-2">
                  <StatusBadge status={request.status} />
                  <span className="text-xs text-muted-foreground">{formatDate(request.created_at, locale, true)}</span>
                </div>

                <RequestStepper request={request} />

                <dl className="grid grid-cols-2 gap-4">
                  <Field label={t("phone")} value={request.student_detail.phone} />
                  <Field label={t("email")} value={request.student_detail.email} />
                  <Field label={t("batch")} value={`${request.offering.term}${request.offering.section_code ? ` · ${request.offering.section_code}` : ""}`} />
                  <Field label={t("coupon")} value={request.coupon_code} />
                  <Field label={t("note")} value={request.note} />
                </dl>

                {Number(request.amount_due) > 0 ? (
                  <dl className="grid grid-cols-3 gap-3 rounded-xl bg-muted/50 p-4 text-sm">
                    <div><dt className="text-xs text-muted-foreground">{t("amount_due")}</dt><dd className="font-semibold tabular-nums">{formatBDT(request.amount_due, locale)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">{t("amount_paid")}</dt><dd className="font-semibold tabular-nums">{formatBDT(request.amount_paid, locale)}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">{t("balance")}</dt><dd className="font-semibold tabular-nums">{formatBDT(left, locale)}</dd></div>
                  </dl>
                ) : (
                  <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">{t("no_payment_required")}</p>
                )}

                <section aria-labelledby="pay-list">
                  <h3 id="pay-list" className="mb-2 text-sm font-semibold">{t("payments")}</h3>
                  {request.payments.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">{t("no_payments")}</p>
                  ) : (
                    <ul className="space-y-3">
                      {request.payments.map((p) => (
                        <li key={p.id} className="rounded-xl border border-border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold tabular-nums">{formatBDT(p.amount, locale)}</p>
                              <p className="text-sm text-muted-foreground">{tm(p.method)}</p>
                            </div>
                            <StatusBadge status={p.status} />
                          </div>
                          <dl className="mt-3 grid grid-cols-2 gap-3">
                            <Field label={t("reference")} value={p.reference} />
                            <Field label={t("payer_phone")} value={p.payer_phone} />
                            <Field label={t("paid_at")} value={formatDate(p.paid_at, locale, true)} />
                            <Field label={t("submitted_at")} value={formatDate(p.created_at, locale, true)} />
                            <Field label={t("note")} value={p.note} />
                            <Field label={t("rejection_reason")} value={p.rejection_reason} />
                            <Field label={t("verified_by")} value={p.verified_by_name} />
                          </dl>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {p.proof_url ? (
                              <Button asChild variant="outline" size="sm">
                                <a href={paymentProofUrl(p.id)} target="_blank" rel="noreferrer">
                                  <ExternalLink className="size-4" aria-hidden />
                                  {t("view_proof")}
                                </a>
                              </Button>
                            ) : null}
                            {p.status === "pending" ? (
                              <>
                                <Button size="sm" onClick={() => onVerify(p)} disabled={verify.isPending}>
                                  <Check className="size-4" aria-hidden />
                                  {t("verify")}
                                </Button>
                                <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setReason({ kind: "reject_payment", payment: p })}>
                                  <X className="size-4" aria-hidden />
                                  {t("reject_payment")}
                                </Button>
                              </>
                            ) : null}
                            {p.status === "verified" ? (
                              <Button size="sm" variant="ghost" onClick={() => setReceiptId(p.id)}>
                                <Receipt className="size-4" aria-hidden />
                                {t("receipt")}
                              </Button>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {request.status === "pending" ? (
                  <div className="sticky bottom-0 -mx-4 flex flex-wrap gap-2 border-t border-border bg-background px-4 py-4">
                    <Button onClick={() => setReason({ kind: "approve" })} disabled={busy}>{t("approve")}</Button>
                    <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setReason({ kind: "reject" })} disabled={busy}>
                      {t("reject")}
                    </Button>
                    {left > 0 ? <p className="basis-full text-xs text-muted-foreground">{t("unpaid_hint", { amount: formatBDT(left, locale) })}</p> : null}
                  </div>
                ) : request.decision_reason ? (
                  <p className="rounded-lg bg-muted p-3 text-sm">
                    <span className="font-medium">{t("decision")}: </span>
                    {request.decision_reason}
                    {request.reviewed_by_name ? <span className="text-muted-foreground"> — {request.reviewed_by_name}</span> : null}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <ReasonDialog
        open={reason !== null}
        title={reasonCopy.title}
        confirmLabel={reasonCopy.confirm}
        required={reasonCopy.required}
        destructive={reasonCopy.destructive}
        busy={busy}
        onSubmit={submitReason}
        onClose={() => setReason(null)}
      />
      <ReceiptDialog paymentId={receiptId} onClose={() => setReceiptId(null)} />
    </>
  );
}
