"use client";

import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/app-shell/state-view";
import { Forbidden } from "@/components/auth/forbidden";
import { useAuthStore } from "@/store/auth-store";
import { CouponsTab } from "./coupons-tab";
import { InstructionsTab } from "./instructions-tab";
import { ListingsTab } from "./listings-tab";

export function CatalogManageView() {
  const t = useTranslations("catalog.manage");
  const canManage = useAuthStore((s) => s.hasPermission)("CATALOG_MANAGE");
  if (!canManage) return <Forbidden />;

  return (
    <div className="grid gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <Tabs defaultValue="listings" className="gap-4">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="listings">{t("tabs.listings")}</TabsTrigger>
          <TabsTrigger value="coupons">{t("tabs.coupons")}</TabsTrigger>
          <TabsTrigger value="instructions">{t("tabs.instructions")}</TabsTrigger>
        </TabsList>
        <TabsContent value="listings">
          <ListingsTab />
        </TabsContent>
        <TabsContent value="coupons">
          <CouponsTab />
        </TabsContent>
        <TabsContent value="instructions">
          <InstructionsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
