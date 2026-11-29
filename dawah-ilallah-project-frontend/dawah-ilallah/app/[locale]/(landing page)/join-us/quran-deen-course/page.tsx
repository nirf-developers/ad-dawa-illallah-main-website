"use client";

import { QuranAndDeenForm } from "@/components/forms/join-us/QuranAndDeenForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function QuranDeenCoursePage() {
  const t = useTranslations("forms");

  return (
    <FormPageShell
      title={t("quran_deen.title")}
      description={t("quran_deen.desc")}
      backHref="/join-us"
    >
      <QuranAndDeenForm />
    </FormPageShell>
  );
}
