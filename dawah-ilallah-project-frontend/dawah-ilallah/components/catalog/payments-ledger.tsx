"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Download, ExternalLink, Plus, Receipt, Search, TriangleAlert, Wallet, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { apiErrorMessage, downloadPaymentsCsv, paymentProofUrl, PAYMENT_METHODS, type ManualPayment } from "@/lib/api/catalog";
import { useAuthStore } from "@/store/auth-store";
import { usePaymentSummary, usePayments, useRejectPayment, useVerifyPayment } from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";
import { ReasonDialog } from "./reason-dialog";
import { ReceiptDialog } from "./receipt-dialog";
import { RecordPaymentDialog } from "./record-payment-dialog";
import { StatusBadge } from "./status-badge";

const ALL = "all";
const PAGE_SIZE = 25;

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function PaymentsLedger() {
  const t = useTranslations("catalog.ledger");
  const tm = useTranslations("catalog.methods");
  const locale = useLocale();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canReview = hasPermission("ENROLLMENT_REVIEW");
  const canRecord = canReview || hasPermission("BILLING_RECORD_PAYMENTS");
  const canView = canReview || hasPermission("BILLING_VIEW") || hasPermission("BILLING_RECORD_PAYMENTS");

  const [status, setStatus] = useState(ALL);
  const [method, setMethod] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [recordOpen, setRecordOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<ManualPayment | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const filters = {
    status: status === ALL ? undefined : status,
    method: method === ALL ? undefined : method,
    date_from: from || undefined,
    date_to: to || undefined,
    search: debounced || undefined,
  };
  const q = usePayments({ ...filters, page, page_size: PAGE_SIZE, ordering: "-created_at" }, canView);
  const summary = usePaymentSummary({ date_from: from || undefined, date_to: to || undefined }, canView);
  const verify = useVerifyPayment();
  const reject = useRejectPayment();

  if (!canView) return <Forbidden />;

  const rows = q.data?.results ?? [];
  const totalPages = q.data?.total_pages ?? Math.max(1, Math.ceil((q.data?.count ?? 0) / PAGE_SIZE));
  const by = summary.data?.by_status;
  const filtered = Boolean(filters.status || filters.method || from || to || debounced);

  function reset() {
    setStatus(ALL); setMethod(ALL); setFrom(""); setTo(""); setSearch(""); setPage(1);
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadPaymentsCsv(filters);
    } catch (e) {
      toast.error(apiErrorMessage(e, t("export_failed")));
    } finally {
      setExporting(false);
    }
  }

  async function onVerify(p: ManualPayment) {
    try {
      await verify.mutateAsync(p.id);
      toast.success(t("verified_toast"));
    } catch (e) {
      toast.error(apiErrorMessage(e, t("action_failed")));
    }
  }

  async function onReject(reason: string) {
    if (!rejecting) return;
    try {
      await reject.mutateAsync({ id: rejecting.id, reason });
      toast.success(t("rejected_toast"));
      setRejecting(null);
    } catch (e) {
      toast.error(apiErrorMessage(e, t("action_failed")));
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" onClick={onExport} disabled={exporting}>
              <Download className="size-4" aria-hidden />
              {t("export_csv")}
            </Button>
            {canRecord ? (
              <Button onClick={() => setRecordOpen(true)}>
                <Plus className="size-4" aria-hidden />
                {t("record")}
              </Button>
            ) : null}
          </>
        }
      />

      <section aria-label={t("totals")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={t("tile_verified")} value={formatBDT(by?.verified?.total ?? 0, locale)} hint={t("tile_count", { count: by?.verified?.count ?? 0 })} />
        <Tile label={t("tile_pending")} value={formatBDT(by?.pending?.total ?? 0, locale)} hint={t("tile_count", { count: by?.pending?.count ?? 0 })} />
        <Tile label={t("tile_rejected")} value={formatBDT(by?.rejected?.total ?? 0, locale)} hint={t("tile_count", { count: by?.rejected?.count ?? 0 })} />
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("tile_by_method")}</p>
          {summary.data && Object.keys(summary.data.verified_by_method).length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-sm">
              {Object.entries(summary.data.verified_by_method).map(([m, total]) => (
                <li key={m} className="flex justify-between gap-2">
                  <span className="text-muted-foreground">{tm(m as (typeof PAYMENT_METHODS)[number])}</span>
                  <span className="font-medium tabular-nums">{formatBDT(total, locale)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-sm text-muted-foreground">{t("no_verified_yet")}</p>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search_placeholder")} aria-label={t("search_label")} className="pl-9" />
        </div>
        <div>
          <Label className="sr-only">{t("filter_status")}</Label>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-40" aria-label={t("filter_status")}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("all_statuses")}</SelectItem>
              <SelectItem value="pending">{t("status_pending")}</SelectItem>
              <SelectItem value="verified">{t("status_verified")}</SelectItem>
              <SelectItem value="rejected">{t("status_rejected")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Select value={method} onValueChange={(v) => { setMethod(v); setPage(1); }}>
            <SelectTrigger className="w-40" aria-label={t("filter_method")}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("all_methods")}</SelectItem>
              {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{tm(m)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label={t("date_from")} className="w-40" />
          <span className="text-muted-foreground" aria-hidden>–</span>
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label={t("date_to")} className="w-40" />
        </div>
        {filtered ? <Button variant="ghost" size="sm" onClick={reset}>{t("clear_filters")}</Button> : null}
      </div>

      {q.isPending ? (
        <div className="space-y-2" aria-busy>{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
      ) : q.isError ? (
        <StateView
          icon={TriangleAlert}
          tone="danger"
          title={t("error_title")}
          description={t("error_body")}
          actions={<Button variant="outline" onClick={() => q.refetch()}>{t("retry")}</Button>}
        />
      ) : rows.length === 0 ? (
        <StateView
          icon={Wallet}
          title={filtered ? t("no_match_title") : t("empty_title")}
          description={filtered ? t("no_match_body") : t("empty_body")}
          actions={filtered ? <Button variant="outline" onClick={reset}>{t("clear_filters")}</Button> : undefined}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("col_date")}</TableHead>
                  <TableHead>{t("col_student")}</TableHead>
                  <TableHead>{t("col_course")}</TableHead>
                  <TableHead>{t("col_method")}</TableHead>
                  <TableHead>{t("col_reference")}</TableHead>
                  <TableHead className="text-end">{t("col_amount")}</TableHead>
                  <TableHead>{t("col_status")}</TableHead>
                  <TableHead><span className="sr-only">{t("col_actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(p.created_at, locale)}</TableCell>
                    <TableCell>
                      <p className="font-medium">{p.student_detail.full_name || p.student_detail.username}</p>
                      <p className="text-xs text-muted-foreground">{p.student_detail.phone}</p>
                    </TableCell>
                    <TableCell className="max-w-48 truncate">{p.course_title || "—"}</TableCell>
                    <TableCell>{tm(p.method)}</TableCell>
                    <TableCell>
                      <span className="tabular-nums">{p.reference || "—"}</span>
                      {p.receipt_number ? <p className="text-xs text-muted-foreground">{p.receipt_number}</p> : null}
                    </TableCell>
                    <TableCell className="text-end font-medium tabular-nums">{formatBDT(p.amount, locale)}</TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                      {p.recorded_by_name ? <p className="mt-0.5 text-xs text-muted-foreground">{t("recorded_by", { name: p.recorded_by_name })}</p> : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {p.proof_url ? (
                          <Button asChild variant="ghost" size="icon" className="size-8">
                            <a href={paymentProofUrl(p.id)} target="_blank" rel="noreferrer" aria-label={t("view_proof")}>
                              <ExternalLink className="size-4" aria-hidden />
                            </a>
                          </Button>
                        ) : null}
                        {canReview && p.status === "pending" ? (
                          <>
                            <Button variant="ghost" size="icon" className="size-8 text-success" aria-label={t("verify")} onClick={() => onVerify(p)} disabled={verify.isPending}>
                              <Check className="size-4" aria-hidden />
                            </Button>
                            <Button variant="ghost" size="icon" className="size-8 text-destructive" aria-label={t("reject")} onClick={() => setRejecting(p)}>
                              <X className="size-4" aria-hidden />
                            </Button>
                          </>
                        ) : null}
                        {p.status === "verified" ? (
                          <Button variant="ghost" size="icon" className="size-8" aria-label={t("receipt")} onClick={() => setReceiptId(p.id)}>
                            <Receipt className="size-4" aria-hidden />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 ? (
            <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{t("total", { count: q.data?.count ?? 0 })}</p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="size-4" aria-hidden />{t("previous")}</Button>
                <span className="text-sm tabular-nums text-muted-foreground">{t("page_of", { page, total: totalPages })}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>{t("next")}<ChevronRight className="size-4" aria-hidden /></Button>
              </div>
            </nav>
          ) : null}
        </>
      )}

      <RecordPaymentDialog open={recordOpen} onClose={() => setRecordOpen(false)} />
      <ReceiptDialog paymentId={receiptId} onClose={() => setReceiptId(null)} />
      <ReasonDialog
        open={rejecting !== null}
        title={t("reject_title")}
        confirmLabel={t("reject")}
        required
        destructive
        busy={reject.isPending}
        onSubmit={onReject}
        onClose={() => setRejecting(null)}
      />
    </div>
  );
}
