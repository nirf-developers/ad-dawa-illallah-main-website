"use client";

import { Fragment } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Check, Languages, Monitor, Moon, Sun } from "lucide-react";

import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { NotificationBell } from "@/components/engagement/notification-bell";
import { HOME_ITEM, matchNavItem, isPendingNirfStaff } from "@/lib/navigation/app-nav";
import { useAuthStore } from "@/store/auth-store";

const LOCALE_LABELS: Record<string, string> = { en: "English", bn: "বাংলা" };

function Crumbs() {
  const t = useTranslations("app");
  const pathname = usePathname();
  const section = matchNavItem(pathname);

  // Home → Section → (detail, when the URL goes deeper than the section)
  const crumbs: { label: string; href?: string }[] = [];
  if (section && section.href !== HOME_ITEM.href) {
    crumbs.push({ label: t("nav.home"), href: HOME_ITEM.href });
    const deeper = pathname !== section.href;
    crumbs.push({ label: t(`nav.${section.key}`), href: deeper ? section.href : undefined });
    if (deeper && pathname.endsWith("/content")) crumbs.push({ label: t("nav.content") });
  } else {
    crumbs.push({ label: t("nav.home") });
  }

  return (
    <Breadcrumb aria-label={t("shell.breadcrumb")} className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={`${c.label}-${i}`}>
              <BreadcrumbItem className={last ? "min-w-0" : "hidden sm:inline-flex"}>
                {c.href && !last ? (
                  <BreadcrumbLink asChild>
                    <Link href={c.href}>{c.label}</Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="truncate font-medium">{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
              {!last && <BreadcrumbSeparator className="hidden sm:inline-flex" />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

function LocaleMenu() {
  const t = useTranslations("app.shell");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 px-2.5" aria-label={t("language")}>
          <Languages className="size-4" aria-hidden />
          <span className="text-xs font-semibold uppercase">{locale}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("language")}</DropdownMenuLabel>
        {routing.locales.map((l) => (
          <DropdownMenuItem
            key={l}
            lang={l}
            onSelect={() => {
              // Keep the query string (e.g. ?courseId=) when switching language.
              const search = typeof window !== "undefined" ? window.location.search : "";
              router.replace(`${pathname}${search}`, { locale: l });
            }}
          >
            <span className="flex-1">{LOCALE_LABELS[l] ?? l}</span>
            {l === locale && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeMenu() {
  const t = useTranslations("app.shell");
  const { theme, setTheme } = useTheme();
  const options = [
    { value: "light", label: t("theme_light"), icon: Sun },
    { value: "dark", label: t("theme_dark"), icon: Moon },
    { value: "system", label: t("theme_system"), icon: Monitor },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={t("theme")}>
          <Sun className="size-4 dark:hidden" aria-hidden />
          <Moon className="hidden size-4 dark:block" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("theme")}</DropdownMenuLabel>
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onSelect={() => setTheme(o.value)}>
            <o.icon aria-hidden />
            <span className="flex-1">{o.label}</span>
            {theme === o.value && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppTopbar() {
  const t = useTranslations("app.shell");
  const user = useAuthStore((state) => state.user);

  return (
    <header
      className="sticky top-0 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:px-4 print:hidden"
      style={{ zIndex: "var(--z-sticky)" }}
    >
      <SidebarTrigger className="-ml-1" aria-label={t("toggle_sidebar")} />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />
      <Crumbs />
      <div className="ml-auto flex items-center gap-0.5">
        {user && !isPendingNirfStaff(user) && <NotificationBell />}
        <LocaleMenu />
        <ThemeMenu />
      </div>
    </header>
  );
}
