import { getTranslations } from "next-intl/server";
import { Compass } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/app-shell/state-view";

export default async function NotFound() {
  const t = await getTranslations("app");
  return (
    <main className="flex min-h-[70vh] items-center justify-center">
      <StateView
        icon={Compass}
        title={t("states.not_found_title")}
        description={t("states.not_found_body")}
        actions={
          <Button asChild>
            <Link href="/">{t("common.back_home")}</Link>
          </Button>
        }
      />
    </main>
  );
}
