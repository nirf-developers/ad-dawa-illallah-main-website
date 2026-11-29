"use client";

import { useTranslations } from "next-intl";
import { ShieldOff } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";

/** Page-level "no permission" state, used as the PermissionGuard fallback on app pages. */
export function Forbidden() {
  const t = useTranslations("app");
  return (
    <StateView
      icon={ShieldOff}
      title={t("states.forbidden_title")}
      description={t("states.forbidden_body")}
      actions={
        <Button variant="outline" asChild>
          <Link href="/dashboard">{t("common.back_home")}</Link>
        </Button>
      }
    />
  );
}
