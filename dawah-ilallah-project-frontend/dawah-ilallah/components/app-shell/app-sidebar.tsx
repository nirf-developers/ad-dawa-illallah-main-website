"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuthStore } from "@/store/auth-store";
import { HOME_ITEM, type NavItem, isActive, visibleGroups } from "@/lib/navigation/app-nav";
import { UserMenu } from "@/components/app-shell/user-menu";

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const t = useTranslations("app.nav");
  const { isMobile, setOpenMobile } = useSidebar();
  const active = isActive(pathname, item.href);
  const label = t(item.key);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          onClick={() => isMobile && setOpenMobile(false)}
        >
          <item.icon aria-hidden />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const t = useTranslations("app");
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const groups = visibleGroups(user);

  return (
    <Sidebar collapsible="icon" aria-label={t("shell.main_navigation")}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild className="hover:bg-transparent active:bg-transparent">
              <Link href="/dashboard">
                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-card ring-1 ring-sidebar-border">
                  <Image src="/images/logo.png" alt="" width={28} height={28} className="object-contain" />
                </span>
                <span className="grid min-w-0 leading-tight">
                  <span className="truncate text-sm font-semibold text-sidebar-primary dark:text-sidebar-foreground">
                    {t("brand.name")}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">{t("brand.product")}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <NavLink item={HOME_ITEM} pathname={pathname} />
          </SidebarMenu>
        </SidebarGroup>

        {!user ? (
          <SidebarGroup>
            <SidebarMenu>
              {Array.from({ length: 5 }).map((_, i) => (
                <SidebarMenuItem key={i}>
                  <SidebarMenuSkeleton showIcon />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ) : (
          groups.map(({ group, items }) => (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{t(`groups.${group}`)}</SidebarGroupLabel>
              <SidebarMenu>
                {items.map((item) => (
                  <NavLink key={item.href} item={item} pathname={pathname} />
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))
        )}
      </SidebarContent>

      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
