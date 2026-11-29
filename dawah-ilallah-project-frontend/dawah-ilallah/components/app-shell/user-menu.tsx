"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronsUpDown, ExternalLink, LogOut, UserCog } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/auth-store";
import { apiClient } from "@/lib/api-client";
import { EditProfileDialog } from "@/components/account/edit-profile-dialog";
import { safeImageSrc } from "@/lib/utils";
import { loginPathForPortal, rememberedLoginPortal } from "@/lib/auth-portal";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");
}

export function UserMenu() {
  const t = useTranslations("app.shell");
  const locale = useLocale();
  const { isMobile } = useSidebar();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  const name = user.full_name || user.username;
  const secondary = user.email || (user.nirf_staff_id ? `NIRF · ${user.nirf_staff_id}` : `@${user.username}`);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await apiClient.post("/accounts/auth/logout/", {});
    } catch {
      // The session is cleared locally regardless; the cookies expire on their own.
    } finally {
      logout();
      // Full navigation so every in-memory cache (stores, queries) is dropped.
      window.location.assign(`/${locale}${loginPathForPortal(rememberedLoginPortal())}`);
    }
  };

  const avatar = (
    <Avatar className="size-8 rounded-md">
      {safeImageSrc(user.profile_photo) ? <AvatarImage src={safeImageSrc(user.profile_photo)} alt="" /> : null}
      <AvatarFallback className="rounded-md bg-sidebar-primary text-xs font-semibold uppercase text-sidebar-primary-foreground">
        {initials(name) || "?"}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                size="lg"
                aria-label={t("account")}
                className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              >
                {avatar}
                <span className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">{secondary}</span>
                </span>
                <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" aria-hidden />
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="min-w-60 rounded-lg"
              side={isMobile ? "top" : "right"}
              align="end"
              sideOffset={6}
            >
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2.5 px-2 py-2 text-left text-sm">
                  {avatar}
                  <div className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate font-medium">{name}</span>
                    <span className="truncate text-xs text-muted-foreground">{secondary}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onSelect={() => setProfileOpen(true)}>
                  <UserCog aria-hidden />
                  {t("edit_profile")}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={`/${locale}`}>
                    <ExternalLink aria-hidden />
                    {t("view_site")}
                  </a>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={handleLogout} disabled={signingOut}>
                <LogOut aria-hidden />
                {signingOut ? t("signing_out") : t("log_out")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <EditProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </>
  );
}
