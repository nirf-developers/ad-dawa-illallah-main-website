"use client";

import { Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useReceipt } from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";

function Line({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-6 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end font-medium">{value}</dd>
    </div>
  );
}

/** Printable receipt. Print CSS hides everything except the receipt body. */
export function ReceiptDialog({ paymentId, onClose }: { paymentId: number | null; onClose: () => void }) {
  const t = useTranslations("catalog.receipt");
  const tm = useTranslations("catalog.methods");
  const locale = useLocale();
  const q = useReceipt(paymentId);
  const r = q.data;

  return (
    <Dialog open={paymentId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="print:hidden">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("subtitle")}</DialogDescription>
        </DialogHeader>
        <style>{`@media print { body * { visibility: hidden !important; } #receipt-print, #receipt-print * { visibility: visible !important; } #receipt-print { position: fixed; inset: 0; padding: 32px; background: #fff; color: #000; } }`}</style>

        {q.isPending ? (
          <div className="space-y-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-40 w-full" /></div>
        ) : q.isError || !r ? (
          <p role="alert" className="text-sm text-destructive">{t("load_failed")}</p>
        ) : (
          <>
            <div id="receipt-print" className="rounded-lg border border-border p-5">
              <div className="mb-4 flex items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <p className="text-lg font-semibold">{r.institution.name}</p>
                  {r.institution.address ? <p className="text-xs text-muted-foreground">{r.institution.address}</p> : null}
                  {r.institution.phone || r.institution.email ? (
                    <p className="text-xs text-muted-foreground">{[r.institution.phone, r.institution.email].filter(Boolean).join(" · ")}</p>
                  ) : null}
                </div>
                <div className="text-end">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("receipt_no")}</p>
                  <p className="font-semibold tabular-nums">{r.receipt_number}</p>
                  <p className="text-xs text-muted-foreground">{formatDate(r.issued_at, locale)}</p>
                </div>
              </div>
              <dl className="divide-y divide-border">
                <Line label={t("student")} value={r.student.name} />
                <Line label={t("phone")} value={r.student.phone} />
                <Line label={t("course")} value={r.course?.title} />
                <Line label={t("batch")} value={r.course?.batch} />
                <Line label={t("list_price")} value={r.list_price ? formatBDT(r.list_price, locale) : ""} />
                <Line label={t("discount")} value={r.discount && Number(r.discount) > 0 ? `−${formatBDT(r.discount, locale)}${r.coupon_code ? ` (${r.coupon_code})` : ""}` : ""} />
                <Line label={t("method")} value={tm(r.method)} />
                <Line label={t("reference")} value={r.reference} />
                <Line label={t("paid_on")} value={formatDate(r.paid_at, locale, true)} />
                <Line label={t("verified_by")} value={r.verified_by} />
              </dl>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                <span className="font-semibold">{t("amount_paid")}</span>
                <span className="text-xl font-semibold tabular-nums">{formatBDT(r.amount, locale)}</span>
              </div>
              <p className="mt-4 text-center text-xs text-muted-foreground">{t("computer_generated")}</p>
            </div>
            <div className="flex justify-end print:hidden">
              <Button onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden />
                {t("print")}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
