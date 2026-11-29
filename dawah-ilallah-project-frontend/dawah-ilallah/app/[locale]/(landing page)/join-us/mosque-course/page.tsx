"use client";

import { MosqueCourseForm } from "@/components/forms/join-us/MosqueCourseForm";
import { useTranslations } from "next-intl";
import FormPageShell from "@/components/landing/form-page-shell";

export default function MosqueCoursePage() {
  const t = useTranslations("forms");

  return (
    <FormPageShell
      title={t("mosque_course.title")}
      description={t("mosque_course.desc")}
      backHref="/join-us"
    >
      <MosqueCourseForm />
    </FormPageShell>
  );
}
