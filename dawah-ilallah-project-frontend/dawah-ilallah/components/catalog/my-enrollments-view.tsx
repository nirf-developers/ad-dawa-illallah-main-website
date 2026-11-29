"use client";

import { useState } from "react";
import { BookOpen, GraduationCap, Receipt, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { Link } from "@/i18n/navigation";
import { apiErrorMessage, type EnrollmentRequest } from "@/lib/api/catalog";
import { useCancelRequest, usePaymentInstructions, useRequests } from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";
import { PaymentForm } from "./payment-form";
import { ReceiptDialog } from "./receipt-dialog";
import { RequestStepper } from "./request-stepper";
import { StatusBadge } from "./status-badge";

type Filter = "all" | "pending" | "approved" | "closed";
const FILTER_STATUS: Record<Filter, string | undefined> = {
  all: undefined,
  pending: "pending",
  approved: "approved",
  closed: "rejected,cancelled",
};

function EnrollmentCard({
  request,
  onPay,
  onReceipt,
}: {
  request: EnrollmentRequest;
  onPay: (r: EnrollmentRequest) => void;
  onReceipt: (paymentId: number) => void;
}) {
  const t = useTranslations("catalog.my");
  const tm = useTranslations("catalog.methods");
  const locale = useLocale();
  const confirm = useConfirm();
  const cancel = useCancelRequest();

  const left = Math.max(0, Number(request.amount_due) - Number(request.amount_paid));
  const canPay = request.status === "pending" && (request.payment_status === "awaiting" || request.payment_status === "rejected") && left > 0;

  async function onCancel() {
    const ok = await confirm({
      title: t("cancel_title"),
      description: t("cancel_body", { course: request.course_title }),
      confirmLabel: t("cancel_confirm"),
      cancelLabel: t("keep"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await cancel.mutateAsync(request.id);
      toast.success(t("cancelled"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("cancel_failed")));
    }
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-5 md:p-6" aria-labelledby={`req-${request.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`req-${request.id}`} className="text-lg font-semibold">
            {request.listing_slug ? (
              <Link href={`/course/${request.listing_slug}`} className="hover:underline">{request.course_title}</Link>
            ) : (
              request.course_title
            )}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {request.offering.term}
            {request.offering.section_code ? ` · ${request.offering.section_code}` : ""}
            {request.offering.start_date ? ` · ${t("starts", { date: formatDate(request.offering.start_date, locale) })}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{t("applied_on", { date: formatDate(request.created_at, locale) })}</p>
        </div>
        <StatusBadge status={request.status} />
      </div>

      <div className="mt-5"><RequestStepper request={request} /></div>

      {request.decision_reason && (request.status === "rejected" || request.status === "approved") ? (
        <p className="mt-4 rounded-lg bg-muted p-3 text-sm">
          <span className="font-medium">{t("staff_note")}: </span>
          {request.decision_reason}
        </p>
      ) : null}

      {Number(request.amount_due) > 0 ? (
        <dl className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-muted/50 p-4 text-sm">
          <div><dt className="text-xs text-muted-foreground">{t("amount_due")}</dt><dd className="font-semibold tabular-nums">{formatBDT(request.amount_due, locale)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("amount_paid")}</dt><dd className="font-semibold tabular-nums">{formatBDT(request.amount_paid, locale)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{t("balance")}</dt><dd className="font-semibold tabular-nums">{formatBDT(left, locale)}</dd></div>
        </dl>
      ) : null}

      {request.payments.length > 0 ? (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold">{t("payments")}</h3>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {request.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium tabular-nums">
                    {formatBDT(p.amount, locale)} · {tm(p.method)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.reference ? `${t("ref")} ${p.reference} · ` : ""}
                    {formatDate(p.created_at, locale)}
                  </p>
                  {p.status === "rejected" && p.rejection_reason ? (
                    <p className="mt-1 text-xs text-destructive">{p.rejection_reason}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} />
                  {p.status === "verified" ? (
                    <Button variant="ghost" size="sm" onClick={() => onReceipt(p.id)}>
                      <Receipt className="size-4" aria-hidden />
                      {t("receipt")}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {request.status === "approved" ? (
          <Button asChild><Link href="/course-content"><BookOpen className="size-4" aria-hidden />{t("go_to_course")}</Link></Button>
        ) : null}
        {canPay ? (
          <Button onClick={() => onPay(request)}>
            {request.payment_status === "rejected" ? t("resubmit_payment") : t("submit_payment")}
          </Button>
        ) : null}
        {request.status === "pending" ? (
          <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={onCancel} disabled={cancel.isPending}>
            {t("cancel_request")}
          </Button>
        ) : null}
        {request.status === "rejected" || request.status === "cancelled" ? (
          request.listing_slug ? (
            <Button asChild variant="outline"><Link href={`/course/${request.listing_slug}/enroll`}>{t("apply_again")}</Link></Button>
          ) : null
        ) : null}
      </div>
    </article>
  );
}

export function MyEnrollmentsView() {
  const t = useTranslations("catalog.my");
  const [filter, setFilter] = useState<Filter>("all");
  const [payFor, setPayFor] = useState<EnrollmentRequest | null>(null);
  const [receiptId, setReceiptId] = useState<number | null>(null);
  const q = useRequests({ mine: 1, status: FILTER_STATUS[filter], page_size: 50 });
  const instructions = usePaymentInstructions();

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<Button asChild variant="outline"><Link href="/course">{t("browse")}</Link></Button>}
      />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList className="h-auto flex-wrap justify-start">
          {(["all", "pending", "approved", "closed"] as Filter[]).map((f) => (
            <TabsTrigger key={f} value={f}>{t(`filter_${f}`)}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {q.isPending ? (
        <div className="space-y-4" aria-busy>
          {[0, 1].map((i) => <Skeleton key={i} className="h-56 w-full rounded-2xl" />)}
        </div>
      ) : q.isError ? (
        <StateView
          icon={TriangleAlert}
          tone="danger"
          title={t("error_title")}
          description={t("error_body")}
          actions={<Button variant="outline" onClick={() => q.refetch()}>{t("retry")}</Button>}
        />
      ) : q.data.results.length === 0 ? (
        <StateView
          icon={GraduationCap}
          title={filter === "all" ? t("empty_title") : t("empty_filtered_title")}
          description={filter === "all" ? t("empty_body") : t("empty_filtered_body")}
          actions={filter === "all" ? <Button asChild><Link href="/course">{t("browse")}</Link></Button> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {q.data.results.map((r) => (
            <EnrollmentCard key={r.id} request={r} onPay={setPayFor} onReceipt={setReceiptId} />
          ))}
        </div>
      )}

      <Dialog open={payFor !== null} onOpenChange={(o) => !o && setPayFor(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("pay_dialog_title")}</DialogTitle>
            <DialogDescription>{payFor?.course_title}</DialogDescription>
          </DialogHeader>
          {payFor ? (
            <PaymentForm request={payFor} instructions={instructions.data ?? []} onSubmitted={() => setPayFor(null)} />
          ) : null}
        </DialogContent>
      </Dialog>

      <ReceiptDialog paymentId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}
