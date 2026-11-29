"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("app");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center pt-24">
      <StateView
        icon={TriangleAlert}
        tone="danger"
        title={t("states.error_title")}
        description={t("states.error_body")}
        actions={
          <>
            <Button className="rounded-full" onClick={reset}>
              <RotateCcw aria-hidden />
              {t("common.retry")}
            </Button>
            <Button variant="outline" className="rounded-full" asChild>
              <Link href="/">{t("common.back_home")}</Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
