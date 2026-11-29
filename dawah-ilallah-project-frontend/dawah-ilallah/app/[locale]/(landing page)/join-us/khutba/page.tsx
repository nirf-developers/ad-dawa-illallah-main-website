"use client";

import { KhutbaForm } from "@/components/forms/join-us/KhutbaForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function KhutbaPage() {
  const t = useTranslations("forms");

  return (
    <FormPageShell
      title={t("khutba.title")}
      description={t("khutba.desc")}
      backHref="/join-us"
    >
      <KhutbaForm />
    </FormPageShell>
  );
}
