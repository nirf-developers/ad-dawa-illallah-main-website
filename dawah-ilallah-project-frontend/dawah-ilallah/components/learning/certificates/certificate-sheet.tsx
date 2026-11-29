"use client";

import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { Award } from "lucide-react";

import type { Certificate } from "@/lib/api/learning";

export function verifyUrl(code: string, locale: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/${locale}/verify/${code}`;
}

export function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", { dateStyle: "long" }).format(new Date(iso));
}

/**
 * Print rules: when this sheet is on screen and the user prints, only the
 * sheet is visible, scaled to a full A4 landscape page.
 */
const PRINT_CSS = `
@media print {
  @page { size: A4 landscape; margin: 0; }
  body * { visibility: hidden !important; }
  [role="dialog"] { transform: none !important; inset: 0 !important; max-width: none !important; overflow: visible !important; border: 0 !important; box-shadow: none !important; }
  #certificate-print, #certificate-print * { visibility: visible !important; }
  #certificate-print {
    position: fixed !important; inset: 0 !important; width: 297mm !important; height: 210mm !important;
    max-width: none !important; aspect-ratio: auto !important; border: 0 !important; box-shadow: none !important;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
}`;

export function CertificateSheet({ certificate }: { certificate: Certificate }) {
  const t = useTranslations("learning.certificates");
  const locale = useLocale();

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div
        id="certificate-print"
        className="relative mx-auto flex aspect-[297/210] w-full max-w-4xl flex-col items-center justify-between overflow-hidden rounded-lg border bg-card p-[4%] text-center text-foreground shadow-sm"
      >
        <div aria-hidden className="pointer-events-none absolute inset-[2.5%] rounded-md border-2 border-primary/40" />
        <div aria-hidden className="pointer-events-none absolute inset-[3.5%] rounded border border-primary/20" />

        <div className="relative z-10 flex flex-col items-center gap-3 pt-[2%]">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Award className="size-6" aria-hidden />
          </span>
          <p className="text-sm font-medium tracking-wide text-muted-foreground">{certificate.institution_name}</p>
          <h2 className="text-2xl font-semibold tracking-tight md:text-4xl">{t("title")}</h2>
        </div>

        <div className="relative z-10 space-y-2 md:space-y-3">
          <p className="text-xs text-muted-foreground md:text-sm">{t("presented_to")}</p>
          <p className="text-2xl font-semibold text-primary md:text-5xl">{certificate.student_name}</p>
          <p className="text-xs text-muted-foreground md:text-sm">{t("for_completing")}</p>
          <p className="mx-auto max-w-[80%] text-lg font-semibold md:text-3xl">{certificate.course_title}</p>
          <p className="text-xs tabular-nums text-muted-foreground md:text-sm">
            {[
              certificate.course_code,
              certificate.term_name,
              certificate.grade ? t("grade_value", { grade: certificate.grade }) : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <div className="relative z-10 flex w-full items-end justify-between gap-4 px-[2%] pb-[1%] text-left">
          <div className="text-xs md:text-sm">
            <p className="text-muted-foreground">{t("issued_on")}</p>
            <p className="font-medium tabular-nums">{formatDate(certificate.issue_date, locale)}</p>
          </div>
          <div className="text-center text-[10px] text-muted-foreground md:text-xs">
            <p className="font-mono text-sm font-semibold tracking-widest text-foreground">{certificate.code}</p>
            <p>{t("verify_hint")}</p>
          </div>
          <div className="rounded-md bg-white p-1.5">
            <QRCodeSVG value={verifyUrl(certificate.code, locale)} size={72} level="M" bgColor="#ffffff" fgColor="#000000" title={t("qr_label")} />
          </div>
        </div>

        {certificate.is_revoked && (
          <div
            aria-hidden
            className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 text-5xl font-bold uppercase tracking-widest text-destructive md:text-7xl"
          >
            <span className="-rotate-12 rounded-md border-4 border-destructive px-6 py-2">{t("revoked")}</span>
          </div>
        )}
      </div>
    </>
  );
}
