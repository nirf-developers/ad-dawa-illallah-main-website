"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("app");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StateView
      icon={TriangleAlert}
      tone="danger"
      title={t("states.error_title")}
      description={t("states.error_body")}
      actions={
        <>
          <Button onClick={reset}>
            <RotateCcw aria-hidden />
            {t("common.retry")}
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard">{t("common.back_home")}</Link>
          </Button>
        </>
      }
    >
      {error.digest ? (
        <p className="mt-3 font-mono text-xs text-muted-foreground">{t("states.error_ref", { digest: error.digest })}</p>
      ) : null}
    </StateView>
  );
}
