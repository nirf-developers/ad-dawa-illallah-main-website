import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CatalogManageView } from "@/components/catalog/manage/catalog-manage-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog.manage");
  return { title: t("title") };
}

export default function CatalogManagePage() {
  return <CatalogManageView />;
}
