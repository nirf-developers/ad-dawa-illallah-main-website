"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BadgeCheck, CircleAlert, RotateCcw, ScanSearch, ShieldX } from "lucide-react";

import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useVerifyCertificate } from "@/lib/queries/learning";
import { formatDate } from "./certificate-sheet";

function CodeForm({ initial }: { initial: string }) {
  const t = useTranslations("learning.verify");
  const router = useRouter();
  const [value, setValue] = useState(initial);
  return (
    <form
      className="mt-6 flex flex-col gap-2 text-left sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const code = value.trim().toUpperCase();
        if (code) router.push(`/verify/${encodeURIComponent(code)}`);
      }}
    >
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="verify-code">{t("code_label")}</Label>
        <Input
          id="verify-code"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="ABCD234567"
          className="font-mono uppercase tracking-widest"
          autoComplete="off"
          maxLength={16}
        />
      </div>
      <Button type="submit" disabled={!value.trim()}>
        <ScanSearch aria-hidden />
        {t("verify")}
      </Button>
    </form>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col justify-center px-4 py-16">
      <div className="rounded-xl border bg-card p-6 text-center shadow-sm md:p-8">{children}</div>
    </main>
  );
}

function Icon({ tone, children }: { tone: "success" | "destructive" | "neutral"; children: React.ReactNode }) {
  const cls =
    tone === "success"
      ? "bg-success-soft text-success"
      : tone === "destructive"
        ? "bg-destructive-soft text-destructive"
        : "bg-accent text-accent-foreground";
  return <span className={`mx-auto mb-4 flex size-14 items-center justify-center rounded-full ${cls}`}>{children}</span>;
}

export function VerifyCertificateView({ code }: { code: string }) {
  const t = useTranslations("learning.verify");
  const locale = useLocale();
  const { data, isPending, isError, refetch } = useVerifyCertificate(code);

  if (!code) {
    return (
      <Shell>
        <Icon tone="neutral">
          <ScanSearch className="size-7" aria-hidden />
        </Icon>
        <h1 className="text-xl font-semibold text-foreground">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("intro")}</p>
        <CodeForm initial="" />
      </Shell>
    );
  }

  if (isPending) {
    return (
      <Shell>
        <Skeleton className="mx-auto mb-4 size-14 rounded-full" />
        <Skeleton className="mx-auto h-6 w-48" />
        <Skeleton className="mx-auto mt-3 h-4 w-64" />
        <span className="sr-only" role="status">
          {t("checking")}
        </span>
      </Shell>
    );
  }

  if (isError) {
    return (
      <Shell>
        <Icon tone="destructive">
          <CircleAlert className="size-7" aria-hidden />
        </Icon>
        <h1 className="text-xl font-semibold text-foreground">{t("error_title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("error_body")}</p>
        <Button variant="outline" className="mt-6" onClick={() => refetch()}>
          <RotateCcw aria-hidden />
          {t("retry")}
        </Button>
      </Shell>
    );
  }

  if (!data) {
    return (
      <Shell>
        <Icon tone="destructive">
          <ShieldX className="size-7" aria-hidden />
        </Icon>
        <h1 className="text-xl font-semibold text-foreground">{t("not_found_title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("not_found_body", { code })}</p>
        <CodeForm initial={code} />
      </Shell>
    );
  }

  if (data.status === "revoked") {
    return (
      <Shell>
        <Icon tone="destructive">
          <ShieldX className="size-7" aria-hidden />
        </Icon>
        <h1 className="text-xl font-semibold text-foreground">{t("revoked_title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("revoked_body")}</p>
        <p className="mt-4 font-mono text-sm tracking-widest text-foreground">{data.code}</p>
      </Shell>
    );
  }

  return (
    <Shell>
      <Icon tone="success">
        <BadgeCheck className="size-7" aria-hidden />
      </Icon>
      <h1 className="text-xl font-semibold text-foreground">{t("valid_title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("valid_body")}</p>
      <dl className="mt-6 divide-y rounded-lg border text-left text-sm">
        {(
          [
            ["student", data.student_name],
            ["course", data.course_title],
            ["institution", data.institution_name],
            ["issued", formatDate(data.issue_date, locale)],
            ["code", data.code],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:justify-between sm:gap-4">
            <dt className="text-muted-foreground">{t(`field_${k}`)}</dt>
            <dd className={k === "code" ? "font-mono tracking-widest text-foreground" : "font-medium text-foreground sm:text-right"}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </Shell>
  );
}
