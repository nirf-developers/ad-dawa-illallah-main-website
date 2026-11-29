"use client";

import { OtherConsultancyForm } from "@/components/forms/consultancy/OtherConsultancyForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function OtherConsultancyPage() {
  const t = useTranslations("consultancy_page");

  return (
    <FormPageShell
      title={t("other_consultancy_title")}
      description={t("other_consultancy_desc")}
      backHref="/consultancy"
    >
      <OtherConsultancyForm />
    </FormPageShell>
  );
}
