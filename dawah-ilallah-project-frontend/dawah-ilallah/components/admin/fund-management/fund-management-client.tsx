"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Coins,
  FileQuestion,
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Wallet,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, StateView } from "@/components/app-shell/state-view";
import { useAuthStore } from "@/store/auth-store";
import {
  CREDIT_CATEGORIES,
  DEPOSIT_CATEGORIES,
  fundsApi,
  useFundAccounts,
  useFundSummary,
  useInvalidateFunds,
  useTransactions,
  type FundAccount,
  type Transaction,
  type TransactionStatus,
} from "@/lib/queries/org";
import { useMutation } from "@tanstack/react-query";
import {
  FilterSelect,
  PageShell,
  PaginationBar,
  Panel,
  SearchInput,
  StatusBadge,
  TableSkeleton,
  Toolbar,
  apiErrorMessage,
  useDateFormat,
  useDebouncedValue,
  useMoney,
  type Tone,
} from "@/components/org-admin/shared/kit";
import { FundAccountDialog, RejectDialog, TransactionDetailSheet, TransactionDialog } from "./fund-dialogs";

export const statusTone: Record<TransactionStatus, Tone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};

export function FundManagementClient() {
  const t = useTranslations("orgAdmin.funds");
  const tCommon = useTranslations("orgAdmin.common");
  const money = useMoney();
  const dates = useDateFormat();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canManageAccounts = hasPermission("FUND_ACCOUNT_MANAGE");
  const canCreate = hasPermission("TRANSACTION_CREATE");
  const canApprove = hasPermission("TRANSACTION_APPROVE");

  const accounts = useFundAccounts();
  const [accountId, setAccountId] = useState<number | null>(null);
  const summary = useFundSummary(accountId);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [category, setCategory] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debouncedSearch = useDebouncedValue(search);

  const txParams = {
    page,
    page_size: pageSize,
    search: debouncedSearch,
    account: accountId ? String(accountId) : undefined,
    status,
    transaction_type: type,
    category,
    created_after: from,
    created_before: to,
    ordering: "-created_at",
  };
  const transactions = useTransactions(txParams);
  const pendingCount = useTransactions({ page: 1, page_size: 1, status: "pending", account: accountId ? String(accountId) : undefined });

  const [txDialog, setTxDialog] = useState(false);
  const [accountDialog, setAccountDialog] = useState<{ open: boolean; account: FundAccount | null }>({ open: false, account: null });
  const [detailId, setDetailId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<Transaction | null>(null);

  const invalidate = useInvalidateFunds();
  const approve = useMutation({
    mutationFn: (id: number) => fundsApi.approve(id),
    onSuccess: () => {
      toast.success(t("toast_approved"));
      invalidate();
    },
    onError: (e) => toast.error(apiErrorMessage(e, t("toast_approve_failed"))),
  });
  const toggleAccount = useMutation({
    mutationFn: (a: FundAccount) => fundsApi.updateAccount(a.id, { is_active: !a.is_active }),
    onSuccess: () => {
      toast.success(tCommon("toast_updated"));
      invalidate();
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_update_failed"))),
  });

  const allAccounts = accounts.data ?? [];
  const totalBalance = allAccounts.filter((a) => a.is_active).reduce((sum, a) => sum + Number(a.current_balance || 0), 0);
  const selectedAccount = allAccounts.find((a) => a.id === accountId) ?? null;
  const filtersActive = search || status !== "all" || type !== "all" || category !== "all" || from || to;
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(1);
  };
  const categories = type === "deposit" ? DEPOSIT_CATEGORIES : type === "credit" ? CREDIT_CATEGORIES : Array.from(new Set([...DEPOSIT_CATEGORIES, ...CREDIT_CATEGORIES]));

  if (accounts.isError) {
    return (
      <PageShell>
        <StateView
          icon={AlertTriangle}
          tone="danger"
          title={tCommon("load_error_title")}
          description={tCommon("load_error_body")}
          actions={<Button variant="outline" onClick={() => accounts.refetch()}>{tCommon("retry")}</Button>}
        />
      </PageShell>
    );
  }

  const rows = transactions.data?.results ?? [];

  return (
    <PageShell>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            {canManageAccounts ? (
              <Button variant="outline" onClick={() => setAccountDialog({ open: true, account: null })}>
                <Wallet aria-hidden />
                {t("new_account")}
              </Button>
            ) : null}
            {canCreate ? (
              <Button onClick={() => setTxDialog(true)} disabled={!allAccounts.some((a) => a.is_active)}>
                <Plus aria-hidden />
                {t("new_transaction")}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex gap-3 rounded-lg border border-info/30 bg-info-soft p-3 text-sm text-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
        <p>{t("workflow_note")}</p>
      </div>

      {/* Summary tiles */}
      <section aria-label={t("summary_label")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {accountId === null ? (
          <>
            <Tile label={t("tile_total_balance")} value={accounts.isLoading ? null : money(totalBalance)} icon={Coins} />
            <Tile label={t("tile_accounts")} value={accounts.isLoading ? null : String(allAccounts.filter((a) => a.is_active).length)} icon={Wallet} />
            <Tile label={t("tile_pending")} value={pendingCount.isLoading ? null : String(pendingCount.data?.count ?? 0)} icon={Clock} tone="warning" />
            <Tile label={t("tile_shown")} value={transactions.isLoading ? null : String(transactions.data?.count ?? 0)} icon={FileQuestion} />
          </>
        ) : (
          <>
            <Tile label={t("tile_balance")} value={summary.data ? money(summary.data.current_balance) : null} icon={Coins} />
            <Tile label={t("tile_deposits")} value={summary.data ? money(summary.data.total_deposits) : null} icon={ArrowDownLeft} tone="success" />
            <Tile label={t("tile_credits")} value={summary.data ? money(summary.data.total_credits) : null} icon={ArrowUpRight} tone="danger" />
            <Tile
              label={t("tile_pending_amounts")}
              value={summary.data ? `+${money(summary.data.pending_deposits)} / −${money(summary.data.pending_credits)}` : null}
              sub={summary.data ? t("pending_count", { count: summary.data.pending_transactions }) : undefined}
              icon={Clock}
              tone="warning"
            />
          </>
        )}
      </section>

      {/* Accounts */}
      <section aria-labelledby="fund-accounts-heading" className="space-y-3">
        <h2 id="fund-accounts-heading" className="text-sm font-semibold text-foreground">
          {t("accounts_heading")}
        </h2>
        {accounts.isLoading ? (
          <div className="flex gap-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-48" />)}
          </div>
        ) : allAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            {t("no_accounts")}
            {canManageAccounts ? (
              <div className="mt-3">
                <Button size="sm" onClick={() => setAccountDialog({ open: true, account: null })}>
                  <Plus aria-hidden />
                  {t("new_account")}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <ul className="flex gap-3 pb-1" role="listbox" aria-label={t("accounts_heading")}>
              <li>
                <AccountChip
                  selected={accountId === null}
                  onSelect={() => { setAccountId(null); setPage(1); }}
                  name={t("all_accounts")}
                  balance={money(totalBalance)}
                />
              </li>
              {allAccounts.map((a) => (
                <li key={a.id} className="relative">
                  <AccountChip
                    selected={accountId === a.id}
                    onSelect={() => { setAccountId(a.id); setPage(1); }}
                    name={a.name}
                    code={a.code}
                    balance={money(a.current_balance)}
                    inactive={!a.is_active}
                    inactiveLabel={tCommon("inactive")}
                  />
                  {canManageAccounts ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" className="absolute right-1 top-1 size-7" aria-label={tCommon("more_actions_for", { name: a.name })}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setAccountDialog({ open: true, account: a })}>
                          <Pencil aria-hidden />
                          {tCommon("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => toggleAccount.mutate(a)}>
                          <Power aria-hidden />
                          {a.is_active ? tCommon("deactivate") : tCommon("activate")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Transactions */}
      <section aria-labelledby="fund-tx-heading" className="space-y-3">
        <h2 id="fund-tx-heading" className="text-sm font-semibold text-foreground">
          {selectedAccount ? t("transactions_for", { name: selectedAccount.name }) : t("transactions_heading")}
        </h2>
        <Toolbar className="sm:items-end">
          <SearchInput value={search} onChange={resetPage(setSearch)} placeholder={t("search_placeholder")} />
          <FilterSelect
            label={tCommon("status")}
            value={status}
            onChange={resetPage(setStatus)}
            options={[
              { value: "all", label: tCommon("status_all") },
              ...(["pending", "approved", "rejected", "cancelled"] as const).map((s) => ({ value: s, label: t(`status.${s}`) })),
            ]}
          />
          <FilterSelect
            label={t("type_label")}
            value={type}
            onChange={(v) => { setType(v); setCategory("all"); setPage(1); }}
            className="sm:w-36"
            options={[
              { value: "all", label: t("type_all") },
              { value: "deposit", label: t("type.deposit") },
              { value: "credit", label: t("type.credit") },
            ]}
          />
          <FilterSelect
            label={t("category_label")}
            value={category}
            onChange={resetPage(setCategory)}
            className="sm:w-36"
            options={[{ value: "all", label: t("category_all") }, ...categories.map((c) => ({ value: c, label: t(`category.${c}`) }))]}
          />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <div className="space-y-1">
              <Label htmlFor="tx-from" className="text-xs text-muted-foreground">{t("from")}</Label>
              <Input id="tx-from" type="date" value={from} max={to || undefined} onChange={(e) => resetPage(setFrom)(e.target.value)} className="sm:w-40" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tx-to" className="text-xs text-muted-foreground">{t("to")}</Label>
              <Input id="tx-to" type="date" value={to} min={from || undefined} onChange={(e) => resetPage(setTo)(e.target.value)} className="sm:w-40" />
            </div>
          </div>
          {filtersActive ? (
            <Button
              variant="ghost"
              onClick={() => { setSearch(""); setStatus("all"); setType("all"); setCategory("all"); setFrom(""); setTo(""); setPage(1); }}
            >
              {tCommon("clear_filters")}
            </Button>
          ) : null}
        </Toolbar>

        <Panel>
          {transactions.isLoading ? (
            <TableSkeleton columns={6} />
          ) : transactions.isError ? (
            <StateView
              icon={AlertTriangle}
              tone="danger"
              title={tCommon("load_error_title")}
              description={tCommon("load_error_body")}
              actions={<Button variant="outline" onClick={() => transactions.refetch()}>{tCommon("retry")}</Button>}
            />
          ) : rows.length === 0 ? (
            <StateView
              icon={filtersActive ? FileQuestion : Coins}
              title={filtersActive ? tCommon("no_matches_title") : t("empty_title")}
              description={filtersActive ? tCommon("no_matches_body") : t("empty_body")}
            />
          ) : (
            <div className={cn(transactions.isFetching && "opacity-70 transition-opacity")}>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("col_date")}</TableHead>
                      <TableHead>{t("col_account")}</TableHead>
                      <TableHead>{t("col_category")}</TableHead>
                      <TableHead className="text-right">{t("col_amount")}</TableHead>
                      <TableHead>{t("col_requested_by")}</TableHead>
                      <TableHead>{tCommon("status")}</TableHead>
                      <TableHead className="text-right">{tCommon("actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">{dates.date(tx.created_at)}</TableCell>
                        <TableCell>
                          <button type="button" className="text-left font-medium hover:underline" onClick={() => setDetailId(tx.id)}>
                            {tx.account_name}
                          </button>
                          <div className="text-xs text-muted-foreground">#{tx.id}</div>
                        </TableCell>
                        <TableCell>{t(`category.${tx.category}`)}</TableCell>
                        <TableCell className="text-right">
                          <Amount tx={tx} money={money} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">{tx.created_by_name || "—"}</TableCell>
                        <TableCell>
                          <StatusBadge tone={statusTone[tx.status]}>{t(`status.${tx.status}`)}</StatusBadge>
                        </TableCell>
                        <TableCell className="text-right">
                          <RowActions
                            tx={tx}
                            canApprove={canApprove}
                            approving={approve.isPending && approve.variables === tx.id}
                            onApprove={() => approve.mutate(tx.id)}
                            onReject={() => setRejecting(tx)}
                            onView={() => setDetailId(tx.id)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="divide-y md:hidden">
                {rows.map((tx) => (
                  <li key={tx.id} className="space-y-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <button type="button" className="min-w-0 text-left" onClick={() => setDetailId(tx.id)}>
                        <p className="truncate font-medium">{tx.account_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {t(`category.${tx.category}`)} · {dates.date(tx.created_at)}
                        </p>
                      </button>
                      <Amount tx={tx} money={money} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone={statusTone[tx.status]}>{t(`status.${tx.status}`)}</StatusBadge>
                      <RowActions
                        tx={tx}
                        canApprove={canApprove}
                        approving={approve.isPending && approve.variables === tx.id}
                        onApprove={() => approve.mutate(tx.id)}
                        onReject={() => setRejecting(tx)}
                        onView={() => setDetailId(tx.id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <PaginationBar
                page={page}
                pageSize={pageSize}
                total={transactions.data?.count ?? 0}
                onPageChange={setPage}
                onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
              />
            </div>
          )}
        </Panel>
      </section>

      <TransactionDialog open={txDialog} onOpenChange={setTxDialog} accounts={allAccounts} defaultAccount={accountId} />
      <FundAccountDialog
        open={accountDialog.open}
        account={accountDialog.account}
        onOpenChange={(open) => setAccountDialog((s) => ({ ...s, open }))}
      />
      <TransactionDetailSheet
        id={detailId}
        onClose={() => setDetailId(null)}
        canApprove={canApprove}
        onApprove={(id) => approve.mutate(id)}
        onReject={(tx) => setRejecting(tx)}
      />
      <RejectDialog tx={rejecting} onClose={() => setRejecting(null)} />
    </PageShell>
  );
}

function Tile({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | null;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "success" | "warning" | "danger";
}) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon
          className={cn(
            "size-4",
            tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : tone === "danger" ? "text-destructive" : "text-muted-foreground"
          )}
          aria-hidden
        />
      </div>
      {value === null ? (
        <Skeleton className="mt-2 h-7 w-24" />
      ) : (
        <p className="mt-1.5 truncate text-xl font-semibold tabular-nums text-foreground">{value}</p>
      )}
      {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
    </div>
  );
}

function AccountChip({
  selected,
  onSelect,
  name,
  code,
  balance,
  inactive,
  inactiveLabel,
}: {
  selected: boolean;
  onSelect: () => void;
  name: string;
  code?: string;
  balance: string;
  inactive?: boolean;
  inactiveLabel?: string;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "flex w-52 flex-col gap-1 rounded-xl border bg-card p-3 pr-9 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected ? "border-primary bg-accent" : "hover:border-primary/40",
        inactive && "opacity-60"
      )}
    >
      <span className="truncate text-sm font-medium text-foreground">{name}</span>
      <span className="text-lg font-semibold tabular-nums text-foreground">{balance}</span>
      <span className="truncate text-xs text-muted-foreground">
        {code}
        {inactive ? ` · ${inactiveLabel}` : ""}
      </span>
    </button>
  );
}

function Amount({ tx, money }: { tx: Transaction; money: (v: string) => string }) {
  const deposit = tx.transaction_type === "deposit";
  return (
    <span className={cn("whitespace-nowrap font-semibold tabular-nums", deposit ? "text-success" : "text-destructive")}>
      {deposit ? "+" : "−"}
      {money(tx.amount)}
    </span>
  );
}

function RowActions({
  tx,
  canApprove,
  approving,
  onApprove,
  onReject,
  onView,
}: {
  tx: Transaction;
  canApprove: boolean;
  approving: boolean;
  onApprove: () => void;
  onReject: () => void;
  onView: () => void;
}) {
  const t = useTranslations("orgAdmin.funds");
  if (tx.status === "pending" && canApprove) {
    return (
      <div className="inline-flex gap-1.5">
        <Button size="sm" variant="outline" onClick={onApprove} disabled={approving} aria-label={t("approve_aria", { id: tx.id })}>
          <Check aria-hidden />
          <span className="hidden lg:inline">{t("approve")}</span>
        </Button>
        <Button size="sm" variant="outline" onClick={onReject} aria-label={t("reject_aria", { id: tx.id })}>
          <X aria-hidden />
          <span className="hidden lg:inline">{t("reject")}</span>
        </Button>
      </div>
    );
  }
  return (
    <Button size="sm" variant="ghost" onClick={onView}>
      {t("details")}
    </Button>
  );
}
