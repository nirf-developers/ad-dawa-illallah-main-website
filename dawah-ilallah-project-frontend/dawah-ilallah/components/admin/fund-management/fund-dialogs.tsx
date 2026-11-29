"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useConfirm } from "@/components/providers/confirm-provider";
import { useAuthStore } from "@/store/auth-store";
import {
  CREDIT_CATEGORIES,
  DEPOSIT_CATEGORIES,
  fundsApi,
  useInvalidateFunds,
  useTransaction,
  type FundAccount,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "@/lib/queries/org";
import { Field, StatusBadge, apiErrorMessage, apiFieldErrors, useDateFormat, useMoney, type Tone } from "@/components/org-admin/shared/kit";

const statusTone: Record<Transaction["status"], Tone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};

/* -------------------------------------------------------------------------- */
/* New transaction                                                            */
/* -------------------------------------------------------------------------- */

export function TransactionDialog({
  open,
  onOpenChange,
  accounts,
  defaultAccount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: FundAccount[];
  defaultAccount: number | null;
}) {
  const t = useTranslations("orgAdmin.funds");
  const tCommon = useTranslations("orgAdmin.common");
  const invalidate = useInvalidateFunds();
  const active = accounts.filter((a) => a.is_active);
  const [account, setAccount] = useState("");
  const [type, setType] = useState<TransactionType>("deposit");
  const [category, setCategory] = useState<TransactionCategory>("donation");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const initial = active.find((a) => a.id === defaultAccount) ?? active[0];
    setAccount(initial ? String(initial.id) : "");
    setType("deposit");
    setCategory("donation");
    setAmount("");
    setDescription("");
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when opened
  }, [open]);

  const categories = type === "deposit" ? DEPOSIT_CATEGORIES : CREDIT_CATEGORIES;

  const create = useMutation({
    mutationFn: () =>
      fundsApi.createTransaction({
        account: Number(account),
        transaction_type: type,
        category,
        amount: Number(amount),
        description: description.trim(),
      }),
    onSuccess: () => {
      toast.success(t("toast_created"));
      invalidate();
      onOpenChange(false);
    },
    onError: (e) => {
      setErrors(apiFieldErrors(e));
      toast.error(apiErrorMessage(e, tCommon("toast_save_failed")));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!account) next.account = tCommon("error_required");
    if (!(Number(amount) > 0)) next.amount = t("error_amount");
    if (!description.trim()) next.description = tCommon("error_required");
    setErrors(next);
    if (Object.keys(next).length === 0) create.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !create.isPending && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("new_transaction")}</DialogTitle>
          <DialogDescription>{t("transaction_form_description")}</DialogDescription>
        </DialogHeader>
        <form id="tx-form" onSubmit={submit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label id="tx-type-label">{t("type_label")}</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              value={type}
              aria-labelledby="tx-type-label"
              onValueChange={(v) => {
                if (!v) return;
                setType(v as TransactionType);
                setCategory(v === "deposit" ? "donation" : "charity");
              }}
              className="w-full"
            >
              <ToggleGroupItem value="deposit" className="flex-1">
                {t("type.deposit")}
              </ToggleGroupItem>
              <ToggleGroupItem value="credit" className="flex-1">
                {t("type.credit")}
              </ToggleGroupItem>
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">{type === "deposit" ? t("type_deposit_hint") : t("type_credit_hint")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("field_account")} required error={errors.account}>
              {(a) => (
                <Select value={account} onValueChange={setAccount}>
                  <SelectTrigger {...a} className="w-full">
                    <SelectValue placeholder={t("select_account")} />
                  </SelectTrigger>
                  <SelectContent>
                    {active.map((acc) => (
                      <SelectItem key={acc.id} value={String(acc.id)}>
                        {acc.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label={t("category_label")} required error={errors.category}>
              {(a) => (
                <Select value={category} onValueChange={(v) => setCategory(v as TransactionCategory)}>
                  <SelectTrigger {...a} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(`category.${c}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Field>
          </div>
          <Field label={t("field_amount")} required error={errors.amount}>
            {(a) => (
              <Input {...a} type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className="tabular-nums" />
            )}
          </Field>
          <Field label={t("field_description")} required error={errors.description} hint={t("description_hint")}>
            {(a) => <Textarea {...a} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="tx-form" disabled={create.isPending}>
            {create.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {t("submit_for_approval")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Account create / edit                                                      */
/* -------------------------------------------------------------------------- */

export function FundAccountDialog({
  open,
  onOpenChange,
  account,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: FundAccount | null;
}) {
  const t = useTranslations("orgAdmin.funds");
  const tCommon = useTranslations("orgAdmin.common");
  const invalidate = useInvalidateFunds();
  const [form, setForm] = useState({ name: "", code: "", description: "", is_active: true });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setForm({ name: account?.name ?? "", code: account?.code ?? "", description: account?.description ?? "", is_active: account?.is_active ?? true });
    setErrors({});
  }, [open, account]);

  const save = useMutation({
    mutationFn: () => {
      const payload = { name: form.name.trim(), code: form.code.trim(), description: form.description.trim(), is_active: form.is_active };
      return account ? fundsApi.updateAccount(account.id, payload) : fundsApi.createAccount(payload);
    },
    onSuccess: () => {
      toast.success(account ? tCommon("toast_updated") : t("toast_account_created"));
      invalidate();
      // the accounts list lives under the same "funds" key prefix
      onOpenChange(false);
    },
    onError: (e) => {
      setErrors(apiFieldErrors(e));
      toast.error(apiErrorMessage(e, tCommon("toast_save_failed")));
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = tCommon("error_required");
    if (!form.code.trim()) next.code = tCommon("error_required");
    setErrors(next);
    if (Object.keys(next).length === 0) save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !save.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{account ? t("edit_account") : t("new_account")}</DialogTitle>
          <DialogDescription>{t("account_form_description")}</DialogDescription>
        </DialogHeader>
        <form id="account-form" onSubmit={submit} noValidate className="space-y-4">
          <Field label={t("field_account_name")} required error={errors.name}>
            {(a) => <Input {...a} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />}
          </Field>
          <Field label={t("field_account_code")} required error={errors.code} hint={t("account_code_hint")}>
            {(a) => <Input {...a} value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />}
          </Field>
          <Field label={t("field_description")} error={errors.description}>
            {(a) => <Textarea {...a} rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />}
          </Field>
          <div className="flex items-start justify-between gap-3 rounded-lg border p-3">
            <div>
              <Label htmlFor="account-active">{tCommon("active")}</Label>
              <p className="mt-0.5 text-xs text-muted-foreground">{t("account_active_hint")}</p>
            </div>
            <Switch id="account-active" checked={form.is_active} onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))} />
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="account-form" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {account ? tCommon("save_changes") : t("create_account")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Reject                                                                     */
/* -------------------------------------------------------------------------- */

export function RejectDialog({ tx, onClose }: { tx: Transaction | null; onClose: () => void }) {
  const t = useTranslations("orgAdmin.funds");
  const tCommon = useTranslations("orgAdmin.common");
  const invalidate = useInvalidateFunds();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tx) {
      setReason("");
      setError(null);
    }
  }, [tx]);

  const reject = useMutation({
    mutationFn: () => fundsApi.reject((tx as Transaction).id, reason.trim()),
    onSuccess: () => {
      toast.success(t("toast_rejected"));
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(apiErrorMessage(e, t("toast_reject_failed"))),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError(tCommon("error_required"));
      return;
    }
    reject.mutate();
  };

  return (
    <Dialog open={tx !== null} onOpenChange={(o) => !o && !reject.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("reject_title")}</DialogTitle>
          <DialogDescription>{t("reject_description", { id: tx?.id ?? 0 })}</DialogDescription>
        </DialogHeader>
        <form id="reject-form" onSubmit={submit} noValidate>
          <Field label={t("rejection_reason")} required error={error} hint={t("rejection_hint")}>
            {(a) => <Textarea {...a} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={reject.isPending}>
            {tCommon("cancel")}
          </Button>
          <Button type="submit" form="reject-form" variant="destructive" disabled={reject.isPending}>
            {reject.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <X aria-hidden />}
            {t("reject")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* Detail sheet                                                               */
/* -------------------------------------------------------------------------- */

export function TransactionDetailSheet({
  id,
  onClose,
  canApprove,
  onApprove,
  onReject,
}: {
  id: number | null;
  onClose: () => void;
  canApprove: boolean;
  onApprove: (id: number) => void;
  onReject: (tx: Transaction) => void;
}) {
  const t = useTranslations("orgAdmin.funds");
  const tCommon = useTranslations("orgAdmin.common");
  const confirm = useConfirm();
  const money = useMoney();
  const dates = useDateFormat();
  const me = useAuthStore((s) => s.user);
  const invalidate = useInvalidateFunds();
  const { data: tx, isLoading, isError } = useTransaction(id);

  const cancel = useMutation({
    mutationFn: (txId: number) => fundsApi.cancel(txId),
    onSuccess: () => {
      toast.success(t("toast_cancelled"));
      invalidate();
    },
    onError: (e) => toast.error(apiErrorMessage(e, tCommon("toast_update_failed"))),
  });

  const handleCancel = async (txId: number) => {
    const ok = await confirm({ title: t("cancel_title"), description: t("cancel_body"), confirmLabel: t("cancel_confirm"), destructive: true });
    if (ok) cancel.mutate(txId);
  };

  const rows: Array<[string, React.ReactNode]> = tx
    ? [
        [t("col_account"), `${tx.account_name} (${tx.account_code})`],
        [t("type_label"), t(`type.${tx.transaction_type}`)],
        [t("col_category"), t(`category.${tx.category}`)],
        [t("col_requested_by"), tx.created_by_name || "—"],
        [t("col_date"), dates.dateTime(tx.created_at)],
        ...(tx.approved_by_name ? ([[t("decided_by"), tx.approved_by_name]] as Array<[string, React.ReactNode]>) : []),
        ...(tx.approved_at ? ([[t("decided_at"), dates.dateTime(tx.approved_at)]] as Array<[string, React.ReactNode]>) : []),
      ]
    : [];

  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{t("transaction_number", { id: id ?? 0 })}</SheetTitle>
          <SheetDescription>{t("detail_description")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-1/2" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : isError || !tx ? (
            <p className="text-sm text-destructive">{tCommon("load_error_body")}</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-3xl font-semibold tabular-nums">
                  <span className="sr-only">{tx.transaction_type === "deposit" ? "+" : "−"}</span>
                  <span className={tx.transaction_type === "deposit" ? "text-success" : "text-destructive"} aria-hidden>
                    {tx.transaction_type === "deposit" ? "+" : "−"}
                  </span>
                  {money(tx.amount)}
                </p>
                <StatusBadge tone={statusTone[tx.status]}>{t(`status.${tx.status}`)}</StatusBadge>
              </div>
              <dl className="divide-y rounded-xl border">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 px-3 py-2 text-sm">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-right font-medium text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
              {tx.description ? (
                <section>
                  <h3 className="text-sm font-semibold">{t("field_description")}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{tx.description}</p>
                </section>
              ) : null}
              {tx.status === "rejected" && tx.rejection_reason ? (
                <section className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive" role="note">
                  <h3 className="font-semibold">{t("rejection_reason")}</h3>
                  <p className="mt-1 whitespace-pre-wrap">{tx.rejection_reason}</p>
                </section>
              ) : null}
            </>
          )}
        </div>
        {tx && tx.status === "pending" ? (
          <SheetFooter className="flex-row flex-wrap justify-end border-t">
            {me && tx.created_by === me.id ? (
              <Button variant="outline" onClick={() => void handleCancel(tx.id)} disabled={cancel.isPending}>
                {t("cancel_request")}
              </Button>
            ) : null}
            {canApprove ? (
              <>
                <Button variant="outline" onClick={() => onReject(tx)}>
                  <X aria-hidden />
                  {t("reject")}
                </Button>
                <Button
                  onClick={() => {
                    onApprove(tx.id);
                    onClose();
                  }}
                >
                  <Check aria-hidden />
                  {t("approve")}
                </Button>
              </>
            ) : null}
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
