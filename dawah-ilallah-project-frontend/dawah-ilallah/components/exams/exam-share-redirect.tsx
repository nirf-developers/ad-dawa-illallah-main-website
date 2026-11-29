"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FileQuestion, Loader2 } from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";
import { resolveShareToken } from "@/lib/api/exams";

/** Resolves a shared exam link for the signed-in student and forwards to the exam. */
export function ExamShareRedirect({ token }: { token: string }) {
  const t = useTranslations("exams");
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    resolveShareToken(token)
      .then((r) => {
        if (!cancelled) router.replace(`/exams/${r.exam_id}`);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token, router]);

  if (failed) {
    return (
      <StateView
        icon={FileQuestion}
        title={t("share.invalid_title")}
        description={t("share.invalid_body")}
        actions={
          <Button asChild variant="outline">
            <Link href="/exams">{t("intro.back")}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div className="flex items-center justify-center gap-2 p-16 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {t("share.opening")}
    </div>
  );
}
