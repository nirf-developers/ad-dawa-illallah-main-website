"use client";

import { useEffect, useState } from "react";
import { CheckCheck, ChevronLeft, ChevronRight, Inbox, Search, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { apiErrorMessage, type EnrollmentRequest, type Params } from "@/lib/api/catalog";
import { useBulkApprove, useRequestDetail, useRequestSummary, useRequests } from "@/lib/queries/catalog";
import { formatBDT, formatDate } from "./format";
import { RequestPanel } from "./request-panel";
import { StatusBadge } from "./status-badge";

type Tab = "pending" | "to_verify" | "approved" | "rejected" | "all";
const PAGE_SIZE = 20;

function tabParams(tab: Tab): Params {
  switch (tab) {
    case "pending": return { status: "pending" };
    case "to_verify": return { status: "pending", payment: "submitted" };
    case "approved": return { status: "approved" };
    case "rejected": return { status: "rejected,cancelled" };
    default: return {};
  }
}

const PAY_TONE: Record<string, string> = {
  not_required: "text-muted-foreground",
  awaiting: "text-warning",
  submitted: "text-info",
  verified: "text-success",
  rejected: "text-destructive",
};

export function EnrollmentRequestsView() {
  const t = useTranslations("catalog.requests");
  const locale = useLocale();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("pending");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<EnrollmentRequest | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const summary = useRequestSummary();
  const q = useRequests({ ...tabParams(tab), search: debounced, page, page_size: PAGE_SIZE, ordering: "-created_at" });
  const bulk = useBulkApprove();

  const rows = q.data?.results ?? [];
  const totalPages = q.data?.total_pages ?? Math.max(1, Math.ceil((q.data?.count ?? 0) / PAGE_SIZE));
  // After approve/reject/verify the row can leave the current tab's list, so fall back to
  // a fresh detail fetch rather than the snapshot taken when the panel was opened.
  const detail = useRequestDetail(selected?.id ?? null);
  const current = selected ? rows.find((r) => r.id === selected.id) ?? detail.data ?? selected : null;
  const selectable = rows.filter((r) => r.status === "pending");
  const allChecked = selectable.length > 0 && selectable.every((r) => checked.has(r.id));

  function changeTab(next: Tab) {
    setTab(next);
    setPage(1);
    setChecked(new Set());
  }
  function toggle(id: number, on: boolean) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  async function approveSelected() {
    const ids = [...checked];
    const ok = await confirm({
      title: t("bulk_title", { count: ids.length }),
      description: t("bulk_body"),
      confirmLabel: t("bulk_confirm"),
    });
    if (!ok) return;
    try {
      const res = await bulk.mutateAsync(ids);
      setChecked(new Set());
      if (res.failed.length) {
        toast.warning(t("bulk_partial", { ok: res.approved.length, failed: res.failed.length }), {
          description: res.failed.slice(0, 3).map((f) => `#${f.id}: ${f.error}`).join("\n"),
        });
      } else {
        toast.success(t("bulk_done", { count: res.approved.length }));
      }
    } catch (e) {
      toast.error(apiErrorMessage(e, t("bulk_failed")));
    }
  }

  const count = (key: "pending" | "payments_to_verify" | "approved" | "rejected") => summary.data?.[key];
  const TABS: { id: Tab; label: string; badge?: number }[] = [
    { id: "pending", label: t("tab_pending"), badge: count("pending") },
    { id: "to_verify", label: t("tab_to_verify"), badge: count("payments_to_verify") },
    { id: "approved", label: t("tab_approved") },
    { id: "rejected", label: t("tab_rejected") },
    { id: "all", label: t("tab_all") },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
      <PageHeader title={t("title")} description={t("description")} />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={tab} onValueChange={(v) => changeTab(v as Tab)}>
          <TabsList className="h-auto flex-wrap justify-start">
            {TABS.map((x) => (
              <TabsTrigger key={x.id} value={x.id} className="gap-1.5">
                {x.label}
                {x.badge ? (
                  <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold tabular-nums text-primary-foreground">{x.badge}</span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("search_placeholder")}
            aria-label={t("search_label")}
            className="pl-9"
          />
        </div>
      </div>

      {checked.size > 0 ? (
        <div role="region" aria-label={t("bulk_bar")} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-accent/50 px-4 py-3">
          <p className="text-sm font-medium">{t("selected", { count: checked.size })}</p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setChecked(new Set())}>{t("clear_selection")}</Button>
            <Button size="sm" onClick={approveSelected} disabled={bulk.isPending}>
              <CheckCheck className="size-4" aria-hidden />
              {t("approve_selected")}
            </Button>
          </div>
        </div>
      ) : null}

      {q.isPending ? (
        <div className="space-y-2" aria-busy>
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
        </div>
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
          icon={Inbox}
          title={debounced ? t("no_match_title") : t("empty_title")}
          description={debounced ? t("no_match_body") : t(`empty_${tab}`)}
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label={t("select_all")}
                      checked={allChecked}
                      disabled={selectable.length === 0}
                      onCheckedChange={(v) => setChecked(v ? new Set(selectable.map((r) => r.id)) : new Set())}
                    />
                  </TableHead>
                  <TableHead>{t("col_student")}</TableHead>
                  <TableHead>{t("col_course")}</TableHead>
                  <TableHead className="text-end">{t("col_amount")}</TableHead>
                  <TableHead>{t("col_payment")}</TableHead>
                  <TableHead>{t("col_status")}</TableHead>
                  <TableHead>{t("col_date")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} data-state={checked.has(r.id) ? "selected" : undefined}>
                    <TableCell>
                      {r.status === "pending" ? (
                        <Checkbox
                          aria-label={t("select_row", { name: r.student_detail.full_name || r.student_detail.username })}
                          checked={checked.has(r.id)}
                          onCheckedChange={(v) => toggle(r.id, v === true)}
                        />
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setSelected(r)}
                        className="text-start font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {r.student_detail.full_name || r.student_detail.username}
                      </button>
                      <p className="text-xs text-muted-foreground">{r.student_detail.phone || r.student_detail.email}</p>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-56 truncate">{r.course_title}</p>
                      <p className="text-xs text-muted-foreground">{r.offering.term}{r.offering.section_code ? ` · ${r.offering.section_code}` : ""}</p>
                    </TableCell>
                    <TableCell className="text-end tabular-nums">
                      {Number(r.amount_due) > 0 ? formatBDT(r.amount_due, locale) : t("free")}
                    </TableCell>
                    <TableCell>
                      <span className={`text-sm font-medium ${PAY_TONE[r.payment_status] ?? ""}`}>{t(`pay_${r.payment_status}`)}</span>
                    </TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(r.created_at, locale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 ? (
            <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{t("total", { count: q.data?.count ?? 0 })}</p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="size-4" aria-hidden />{t("previous")}
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground">{t("page_of", { page, total: totalPages })}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {t("next")}<ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            </nav>
          ) : null}
        </>
      )}

      <RequestPanel request={current} onClose={() => setSelected(null)} />
    </div>
  );
}
