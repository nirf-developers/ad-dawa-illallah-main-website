"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StateView } from "@/components/app-shell/state-view";
import { useConfirm } from "@/components/providers/confirm-provider";
import { apiErrorMessage, type Coupon } from "@/lib/api/catalog";
import { useCoupons, useDeleteCoupon, useManageListings, useSaveCoupon } from "@/lib/queries/catalog";
import { fieldErrors } from "../errors";
import { formatBDT, formatDate, formatNumber, fromLocalInput, toLocalInput } from "../format";
import { Field, numOrNull, SwitchRow } from "./shared";

const ANY = "any";

type Form = {
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  value: string;
  listing: string;
  valid_from: string;
  valid_until: string;
  max_uses: string;
  is_active: boolean;
};

const toForm = (c: Coupon | null): Form => ({
  code: c?.code ?? "",
  description: c?.description ?? "",
  discount_type: c?.discount_type ?? "percent",
  value: c?.value ?? "",
  listing: c?.listing ? String(c.listing) : ANY,
  valid_from: toLocalInput(c?.valid_from),
  valid_until: toLocalInput(c?.valid_until),
  max_uses: c?.max_uses != null ? String(c.max_uses) : "",
  is_active: c?.is_active ?? true,
});

function CouponDialog({ open, onOpenChange, coupon }: { open: boolean; onOpenChange: (v: boolean) => void; coupon: Coupon | null }) {
  const t = useTranslations("catalog.manage.coupons");
  const tm = useTranslations("catalog.manage");
  const listings = useManageListings(open);
  const save = useSaveCoupon();
  const [form, setForm] = useState<Form>(() => toForm(coupon));
  const [errors, setErrors] = useState<Record<string, string>>({});


  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    try {
      await save.mutateAsync({
        id: coupon?.id,
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discount_type: form.discount_type,
        value: form.value.trim(),
        listing: form.listing === ANY ? null : Number(form.listing),
        valid_from: fromLocalInput(form.valid_from),
        valid_until: fromLocalInput(form.valid_until),
        max_uses: numOrNull(form.max_uses) === null ? null : Number(form.max_uses),
        is_active: form.is_active,
      });
      toast.success(coupon ? t("updated") : t("created"));
      onOpenChange(false);
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(apiErrorMessage(err, tm("save_failed")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{coupon ? t("edit_title") : t("create_title")}</DialogTitle>
          <DialogDescription>{t("dialog_description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="c-code" label={t("code")} error={errors.code} hint={t("code_hint")}>
              <Input
                id="c-code"
                value={form.code}
                className="font-mono uppercase"
                maxLength={40}
                onChange={(e) => set("code", e.target.value.replace(/\s/g, "").toUpperCase())}
                aria-invalid={Boolean(errors.code)}
              />
            </Field>
            <Field id="c-listing" label={t("listing")} error={errors.listing}>
              <Select value={form.listing} onValueChange={(v) => set("listing", v)}>
                <SelectTrigger id="c-listing" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ANY}>{t("all_listings")}</SelectItem>
                  {(listings.data?.results ?? []).map((l) => (
                    <SelectItem key={l.id} value={String(l.id)}>
                      {l.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field id="c-desc" label={t("description")} error={errors.description}>
                <Input id="c-desc" value={form.description} maxLength={255} onChange={(e) => set("description", e.target.value)} />
              </Field>
            </div>
            <Field id="c-type" label={t("discount_type")} error={errors.discount_type}>
              <Select value={form.discount_type} onValueChange={(v) => set("discount_type", v as Form["discount_type"])}>
                <SelectTrigger id="c-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percent">{t("percent")}</SelectItem>
                  <SelectItem value="fixed">{t("fixed")}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field id="c-value" label={form.discount_type === "percent" ? t("value_percent") : t("value_fixed")} error={errors.value}>
              <Input
                id="c-value"
                type="number"
                min={0}
                max={form.discount_type === "percent" ? 100 : undefined}
                step="0.01"
                inputMode="decimal"
                className="tabular-nums"
                value={form.value}
                onChange={(e) => set("value", e.target.value)}
                aria-invalid={Boolean(errors.value)}
              />
            </Field>
            <Field id="c-from" label={t("valid_from")} error={errors.valid_from}>
              <Input id="c-from" type="datetime-local" value={form.valid_from} onChange={(e) => set("valid_from", e.target.value)} />
            </Field>
            <Field id="c-until" label={t("valid_until")} error={errors.valid_until}>
              <Input id="c-until" type="datetime-local" value={form.valid_until} onChange={(e) => set("valid_until", e.target.value)} />
            </Field>
            <Field id="c-max" label={t("max_uses")} error={errors.max_uses} hint={t("max_uses_hint")}>
              <Input id="c-max" type="number" min={1} inputMode="numeric" className="tabular-nums" value={form.max_uses} onChange={(e) => set("max_uses", e.target.value)} />
            </Field>
          </div>
          <SwitchRow id="c-active" label={t("is_active")} checked={form.is_active} onChange={(v) => set("is_active", v)} />
          {errors.non_field_errors ? <p className="text-sm text-destructive">{errors.non_field_errors}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tm("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending || !form.code.trim() || !form.value.trim()}>
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {tm("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CouponsTab() {
  const t = useTranslations("catalog.manage.coupons");
  const tm = useTranslations("catalog.manage");
  const locale = useLocale();
  const confirm = useConfirm();
  const q = useCoupons();
  const del = useDeleteCoupon();
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const rows = q.data?.results ?? [];

  const openDialog = (c: Coupon | null) => {
    setEditing(c);
    setOpen(true);
    setNonce((n) => n + 1);
  };
  const remove = async (c: Coupon) => {
    if (!(await confirm({ title: t("delete_title", { code: c.code }), description: t("delete_description"), destructive: true }))) return;
    try {
      await del.mutateAsync(c.id);
      toast.success(t("deleted"));
    } catch (err) {
      toast.error(apiErrorMessage(err, tm("delete_failed")));
    }
  };

  const expired = (c: Coupon) => Boolean(c.valid_until && new Date(c.valid_until) < new Date());
  const exhausted = (c: Coupon) => c.max_uses != null && c.used_count >= c.max_uses;

  return (
    <div className="grid gap-4">
      <div className="flex justify-end">
        <Button onClick={() => openDialog(null)}>
          <Plus className="size-4" />
          {t("new")}
        </Button>
      </div>
      {q.isLoading ? (
        <div className="grid gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <StateView icon={Tag} title={tm("load_failed")} actions={<Button variant="outline" onClick={() => q.refetch()}>{tm("retry")}</Button>} />
      ) : rows.length === 0 ? (
        <StateView
          icon={Tag}
          title={t("empty_title")}
          description={t("empty_description")}
          actions={<Button onClick={() => openDialog(null)}><Plus className="size-4" />{t("new")}</Button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("code")}</TableHead>
                <TableHead>{t("col_discount")}</TableHead>
                <TableHead>{t("listing")}</TableHead>
                <TableHead>{t("col_validity")}</TableHead>
                <TableHead className="text-right">{t("col_uses")}</TableHead>
                <TableHead>{t("col_status")}</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">{tm("actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="font-mono font-medium">{c.code}</div>
                    {c.description ? <div className="max-w-56 truncate text-xs text-muted-foreground">{c.description}</div> : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {c.discount_type === "percent" ? `${formatNumber(Number(c.value), locale)}%` : formatBDT(c.value, locale)}
                  </TableCell>
                  <TableCell className="text-sm">{c.listing_slug || t("all_listings")}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {c.valid_from || c.valid_until
                      ? `${c.valid_from ? formatDate(c.valid_from, locale) : "…"} – ${c.valid_until ? formatDate(c.valid_until, locale) : "…"}`
                      : t("always")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(c.used_count, locale)}
                    {c.max_uses != null ? ` / ${formatNumber(c.max_uses, locale)}` : ""}
                  </TableCell>
                  <TableCell>
                    {!c.is_active ? (
                      <Badge variant="secondary">{t("inactive")}</Badge>
                    ) : expired(c) ? (
                      <Badge variant="outline">{t("expired")}</Badge>
                    ) : exhausted(c) ? (
                      <Badge variant="outline">{t("used_up")}</Badge>
                    ) : (
                      <Badge>{t("active")}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" aria-label={tm("edit_named", { name: c.code })} onClick={() => openDialog(c)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={tm("delete_named", { name: c.code })}
                        onClick={() => remove(c)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <CouponDialog key={nonce} open={open} onOpenChange={setOpen} coupon={editing} />
    </div>
  );
}
