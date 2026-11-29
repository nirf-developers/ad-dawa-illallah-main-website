import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CheckoutFlow } from "@/components/catalog/checkout-flow";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog.checkout");
  return { title: t("page_title"), robots: { index: false } };
}

export default async function EnrollPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-20 pt-32 md:px-6 md:pt-40">
      <CheckoutFlow slug={id} />
    </main>
  );
}
