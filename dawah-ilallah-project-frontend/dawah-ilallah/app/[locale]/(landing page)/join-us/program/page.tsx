"use client";

import { ProgramForm } from "@/components/forms/join-us/ProgramForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function ProgramPage() {
  const t = useTranslations("forms");

  return (
    <FormPageShell
      title={t("program.title")}
      description={t("program.desc")}
      backHref="/join-us"
    >
      <ProgramForm />
    </FormPageShell>
  );
}
