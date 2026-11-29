import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PaymentsLedger } from "@/components/catalog/payments-ledger";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog.ledger");
  return { title: t("title") };
}

export default function PaymentsPage() {
  return <PaymentsLedger />;
}
