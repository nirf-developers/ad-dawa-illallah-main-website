import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-shell/app-sidebar";
import { AppTopbar } from "@/components/app-shell/app-topbar";
import { RequireAuth } from "@/components/auth/require-auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app.brand");
  // App pages are private: keep them out of search results.
  return { title: { default: t("product"), template: `%s · ${t("product")}` }, robots: { index: false } };
}

/**
 * Authenticated application shell shared by students, instructors and
 * administrators. What each person sees is decided by their permissions
 * (see lib/navigation/app-nav.ts), not by separate layouts.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("app.shell");
  // Remember the collapsed/expanded sidebar across visits (cookie set by SidebarProvider).
  const sidebarCookie = (await cookies()).get("sidebar_state")?.value;
  const defaultOpen = sidebarCookie !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-md"
        style={{ zIndex: "var(--z-tooltip)" }}
      >
        {t("skip_to_content")}
      </a>
      <div className="contents print:hidden">
        <AppSidebar />
      </div>
      <SidebarInset className="min-w-0">
        <AppTopbar />
        <div id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <RequireAuth>{children}</RequireAuth>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
