"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { apiErrorMessage, PAYMENT_METHODS, type PaymentInstruction, type PaymentMethod } from "@/lib/api/catalog";
import { useDeleteInstruction, usePaymentInstructions, useSaveInstruction } from "@/lib/queries/catalog";
import { fieldErrors } from "../errors";
import { Field, SwitchRow } from "./shared";

type Form = Omit<PaymentInstruction, "id" | "institution" | "method_display" | "order"> & { order: string };

const toForm = (p: PaymentInstruction | null): Form => ({
  method: p?.method ?? "bkash",
  label: p?.label ?? "",
  account_name: p?.account_name ?? "",
  account_number: p?.account_number ?? "",
  account_type: p?.account_type ?? "",
  bank_name: p?.bank_name ?? "",
  branch_name: p?.branch_name ?? "",
  routing_number: p?.routing_number ?? "",
  instructions: p?.instructions ?? "",
  is_active: p?.is_active ?? true,
  order: String(p?.order ?? 0),
});

function InstructionDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  item: PaymentInstruction | null;
}) {
  const t = useTranslations("catalog.manage.instructions");
  const tm = useTranslations("catalog.manage");
  const tMethod = useTranslations("catalog.methods");
  const save = useSaveInstruction();
  const [form, setForm] = useState<Form>(() => toForm(item));
  const [errors, setErrors] = useState<Record<string, string>>({});


  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const isBank = form.method === "bank";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    try {
      const trimmed = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]),
      ) as Form;
      await save.mutateAsync({ ...trimmed, id: item?.id, order: Number(form.order) || 0 });
      toast.success(item ? t("updated") : t("created"));
      onOpenChange(false);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(apiErrorMessage(err, tm("save_failed")));
    }
  };

  const text = (k: keyof Form, id: string, label: string, extra?: React.ComponentProps<typeof Input>) => (
    <Field id={id} label={label} error={errors[k]}>
      <Input id={id} value={form[k] as string} onChange={(e) => set(k, e.target.value as never)} {...extra} />
    </Field>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{t("dialog_description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="p-method" label={t("method")} error={errors.method}>
              <Select value={form.method} onValueChange={(v) => set("method", v as PaymentMethod)}>
                <SelectTrigger id="p-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {tMethod(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {text("label", "p-label", t("label"))}
            {text("account_name", "p-aname", t("account_name"))}
            {text("account_number", "p-anum", t("account_number"), { className: "font-mono tabular-nums" })}
            {text("account_type", "p-atype", t("account_type"), { placeholder: t("account_type_placeholder") })}
            {text("order", "p-order", t("order"), { type: "number", inputMode: "numeric" })}
            {isBank ? (
              <>
                {text("bank_name", "p-bank", t("bank_name"))}
                {text("branch_name", "p-branch", t("branch_name"))}
                {text("routing_number", "p-routing", t("routing_number"), { className: "font-mono" })}
              </>
            ) : null}
          </div>
          <Field id="p-instr" label={t("instructions")} error={errors.instructions} hint={t("instructions_hint")}>
            <Textarea id="p-instr" rows={4} value={form.instructions} onChange={(e) => set("instructions", e.target.value)} />
          </Field>
          <SwitchRow id="p-active" label={t("is_active")} hint={t("is_active_hint")} checked={form.is_active} onChange={(v) => set("is_active", v)} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tm("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {tm("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InstructionsTab() {
  const t = useTranslations("catalog.manage.instructions");
  const tm = useTranslations("catalog.manage");
  const tMethod = useTranslations("catalog.methods");
  const confirm = useConfirm();
  const q = usePaymentInstructions();
  const del = useDeleteInstruction();
  const [editing, setEditing] = useState<PaymentInstruction | null>(null);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const rows = [...(q.data ?? [])].sort((a, b) => a.order - b.order || a.id - b.id);

  const openDialog = (p: PaymentInstruction | null) => {
    setEditing(p);
    setOpen(true);
    setNonce((n) => n + 1);
  };
  const remove = async (p: PaymentInstruction) => {
    const name = p.label || tMethod(p.method);
    if (!(await confirm({ title: t("delete_title", { name }), description: t("delete_description"), destructive: true }))) return;
    try {
      await del.mutateAsync(p.id);
      toast.success(t("deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, tm("delete_failed")));
    }
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t("intro")}</p>
        <Button onClick={() => openDialog(null)} className="shrink-0">
          <Plus className="size-4" />
          {t("new")}
        </Button>
      </div>
      {q.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <StateView icon={Wallet} title={tm("load_failed")} actions={<Button variant="outline" onClick={() => q.refetch()}>{tm("retry")}</Button>} />
      ) : rows.length === 0 ? (
        <StateView
          icon={Wallet}
          title={t("empty_title")}
          description={t("empty_description")}
          actions={<Button onClick={() => openDialog(null)}><Plus className="size-4" />{t("new")}</Button>}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((p) => {
            const name = p.label || tMethod(p.method);
            return (
              <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{name}</p>
                    <p className="text-xs text-muted-foreground">{tMethod(p.method)}{p.account_type ? ` · ${p.account_type}` : ""}</p>
                  </div>
                  <Badge variant={p.is_active ? "default" : "secondary"}>{p.is_active ? t("active") : t("hidden")}</Badge>
                </div>
                <dl className="grid gap-1 text-sm">
                  {p.account_number ? (
                    <div className="flex gap-2">
                      <dt className="text-muted-foreground">{t("account_number")}:</dt>
                      <dd className="font-mono tabular-nums">{p.account_number}</dd>
                    </div>
                  ) : null}
                  {p.account_name ? (
                    <div className="flex gap-2">
                      <dt className="text-muted-foreground">{t("account_name")}:</dt>
                      <dd>{p.account_name}</dd>
                    </div>
                  ) : null}
                  {p.bank_name ? (
                    <div className="flex gap-2">
                      <dt className="text-muted-foreground">{t("bank_name")}:</dt>
                      <dd>{[p.bank_name, p.branch_name].filter(Boolean).join(", ")}</dd>
                    </div>
                  ) : null}
                </dl>
                {p.instructions ? <p className="line-clamp-2 whitespace-pre-line text-xs text-muted-foreground">{p.instructions}</p> : null}
                <div className="mt-auto flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openDialog(p)} aria-label={tm("edit_named", { name })}>
                    <Pencil className="size-4" />
                    {tm("edit")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => remove(p)}
                    aria-label={tm("delete_named", { name })}
                  >
                    <Trash2 className="size-4" />
                    {tm("delete")}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <InstructionDialog key={nonce} open={open} onOpenChange={setOpen} item={editing} />
    </div>
  );
}
