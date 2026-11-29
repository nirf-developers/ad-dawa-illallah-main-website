"use client";

import { AlItisamForm } from "@/components/forms/join-us/AlItisamForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function AlItisamPage() {
  const t = useTranslations("forms");

  return (
    <FormPageShell
      title={t("al_itisam.title")}
      description={t("al_itisam.desc")}
      backHref="/join-us"
    >
      <AlItisamForm />
    </FormPageShell>
  );
}
