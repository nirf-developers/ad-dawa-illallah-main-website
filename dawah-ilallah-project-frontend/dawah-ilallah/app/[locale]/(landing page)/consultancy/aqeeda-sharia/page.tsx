"use client";

import { AqeedaShariaForm } from "@/components/forms/consultancy/AqeedaShariaForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function AqeedaShariaPage() {
  const t = useTranslations("consultancy_page");

  return (
    <FormPageShell
      title={t("aqeeda_sharia_title")}
      description={t("aqeeda_sharia_desc")}
      backHref="/consultancy"
    >
      <AqeedaShariaForm />
    </FormPageShell>
  );
}
