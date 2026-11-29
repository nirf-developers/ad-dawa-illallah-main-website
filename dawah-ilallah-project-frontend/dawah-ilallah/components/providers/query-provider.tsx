"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AxiosError } from "axios";

/**
 * Shared server-state cache. New data fetching should go through
 * `useQuery` / `useMutation` (see `lib/queries/*`) instead of ad-hoc
 * `useEffect` + store fetches, so screens get caching, de-duplication and
 * background refresh for free.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              // Auth/permission/not-found errors won't fix themselves.
              const status = (error as AxiosError | undefined)?.response?.status;
              if (status && [401, 403, 404].includes(status)) return false;
              return failureCount < 2;
            },
          },
        },
      })
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
