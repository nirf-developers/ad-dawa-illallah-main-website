import { getTranslations } from "next-intl/server";

import { VerifyCertificateView } from "@/components/learning/certificates/verify-certificate";

export async function generateMetadata() {
  const t = await getTranslations("learning.verify");
  return { title: t("meta_title"), robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <VerifyCertificateView code={decodeURIComponent(code).trim().toUpperCase()} />;
}
