"use client";

import * as React from "react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useAuth } from "@/hooks/use-auth";
import { Skeleton } from "@/components/ui/skeleton";
import { routing } from "@/i18n/routing";
import { loginPathForPortal, rememberedLoginPortal } from "@/lib/auth-portal";

function getLocaleFromPathname(pathname: string) {
  const seg = pathname.split("/")[1] ?? "";
  return (routing.locales as readonly string[]).includes(seg) ? seg : routing.defaultLocale;
}

type RequireAuthProps = {
  children: React.ReactNode;
};

export function RequireAuth({ children }: RequireAuthProps) {
  const router = useRouter();
  const pathname = usePathname();

  const { isAuthenticated, loading, hasCheckedAuth } = useAuth(true);

  useEffect(() => {
    if (!hasCheckedAuth || loading) return;
    if (isAuthenticated) return;

    const locale = getLocaleFromPathname(pathname || "/");
    const nextParam = encodeURIComponent(pathname || `/${locale}`);
    router.replace(`/${locale}${loginPathForPortal(rememberedLoginPortal())}?next=${nextParam}`);
  }, [hasCheckedAuth, isAuthenticated, loading, pathname, router]);

  if (!hasCheckedAuth || loading) {
    return (
      <div className="p-6">
        <Skeleton className="h-6 w-40" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-5/6" />
          <Skeleton className="h-10 w-2/3" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;
  return <>{children}</>;
}



