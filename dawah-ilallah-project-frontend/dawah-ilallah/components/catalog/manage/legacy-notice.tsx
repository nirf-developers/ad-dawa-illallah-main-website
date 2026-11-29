"use client";

import { ArrowRight, Info } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { useAuthStore } from "@/store/auth-store";

/** Shown on the legacy /public-courses page: enrollable listings now live in /catalog-manage. */
export function LegacyCatalogNotice() {
  const t = useTranslations("catalog.manage.legacy");
  const canManage = useAuthStore((s) => s.hasPermission)("CATALOG_MANAGE");
  return (
    <div role="note" className="flex flex-col gap-3 rounded-xl border border-info/30 bg-info-soft p-4 sm:flex-row sm:items-center">
      <Info className="size-5 shrink-0 text-info" aria-hidden />
      <div className="flex-1 text-sm">
        <p className="font-medium">{t("title")}</p>
        <p className="text-muted-foreground">{t("body")}</p>
      </div>
      {canManage ? (
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link href="/catalog-manage">
            {t("cta")}
            <ArrowRight className="size-4" />
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
