import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import PageHeader from "@/components/landing/page-header";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("courses_page");
  return { title: t("title"), description: t("desc") };
}

export default async function CoursesPage() {
  const t = await getTranslations("courses_page");

  return (
    <div className="min-h-screen">
      <PageHeader title={t("title")} lede={t("desc")} image="/images/img-3.jpg" />
      <main className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-20">
        <CatalogBrowser />
      </main>
    </div>
  );
}
