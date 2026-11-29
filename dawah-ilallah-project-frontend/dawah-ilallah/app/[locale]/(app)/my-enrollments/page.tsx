import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MyEnrollmentsView } from "@/components/catalog/my-enrollments-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog.my");
  return { title: t("title") };
}

export default function MyEnrollmentsPage() {
  return <MyEnrollmentsView />;
}
