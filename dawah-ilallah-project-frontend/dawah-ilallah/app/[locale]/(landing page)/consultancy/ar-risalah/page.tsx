"use client";

import { ArRisalahForm } from "@/components/forms/consultancy/ArRisalahForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function ArRisalahPage() {
  const t = useTranslations("consultancy_page");

  return (
    <FormPageShell
      title={t("ar_risalah_title")}
      description={t("ar_risalah_desc")}
      backHref="/consultancy"
    >
      <ArRisalahForm />
    </FormPageShell>
  );
}
