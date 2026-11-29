"use client";

import { Landmark, Smartphone, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

import type { PaymentInstruction } from "@/lib/api/catalog";
import { CopyButton } from "./copy-button";

function Row({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-1 text-sm font-medium tabular-nums">
        <span className="break-all text-end">{value}</span>
        {copy ? <CopyButton value={value} label={label} /> : null}
      </dd>
    </div>
  );
}

/** Where to send the money: one card per active account of the institution. */
export function PaymentInstructionsPanel({ instructions, method }: { instructions: PaymentInstruction[]; method?: string }) {
  const t = useTranslations("catalog.instructions");
  const tm = useTranslations("catalog.methods");
  const list = method ? instructions.filter((i) => i.method === method) : instructions;

  if (list.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        {method ? t("none_for_method") : t("none")}
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {list.map((i) => {
        const Icon = i.method === "bank" ? Landmark : i.method === "cash" ? Wallet : Smartphone;
        return (
          <li key={i.id} className="rounded-xl border border-border bg-card p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Icon className="size-4" aria-hidden />
              </span>
              <h4 className="font-semibold">{i.label || tm(i.method)}</h4>
            </div>
            <dl className="divide-y divide-border">
              <Row label={t("account_name")} value={i.account_name} />
              <Row label={i.method === "bank" ? t("account_number") : t("number")} value={i.account_number} copy />
              <Row label={t("account_type")} value={i.account_type} />
              <Row label={t("bank_name")} value={i.bank_name} />
              <Row label={t("branch_name")} value={i.branch_name} />
              <Row label={t("routing_number")} value={i.routing_number} copy />
            </dl>
            {i.instructions ? <p className="mt-3 whitespace-pre-line text-sm text-muted-foreground">{i.instructions}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}
