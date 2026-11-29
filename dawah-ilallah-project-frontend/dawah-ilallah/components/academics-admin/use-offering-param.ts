"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

import { usePathname, useRouter } from "@/i18n/navigation";

/**
 * The selected offering id, kept in the `?offering=` query so a screen can be
 * linked to and survives a refresh.
 */
export function useOfferingParam(): [number | null, (id: number | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = Number(params.get("offering"));
  const value = Number.isFinite(raw) && raw > 0 ? raw : null;

  const setValue = useCallback(
    (id: number | null) => {
      const next = new URLSearchParams(params.toString());
      if (id) next.set("offering", String(id));
      else next.delete("offering");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, router, pathname]
  );

  return [value, setValue];
}
