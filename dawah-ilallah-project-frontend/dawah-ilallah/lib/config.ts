/**
 * Single source of truth for the backend API base URL.
 *
 * - `API_BASE_URL` is for browser-side code (client components, "use client"
 *   files). It must be a URL reachable from the visitor's browser, so it is
 *   read from `NEXT_PUBLIC_API_URL` (inlined at build time).
 * - `SERVER_API_BASE_URL` is for `async` server components / route handlers
 *   that run inside the Next.js server (e.g. in a Docker container). In that
 *   environment `localhost` usually refers to the container itself, not the
 *   API, so this can be pointed at an internal/service-network URL via
 *   `API_INTERNAL_URL`. It falls back to the public URL when unset, which is
 *   fine for local dev where everything runs on the host.
 *
 * Both fall back to the local dev backend when no env var is provided so
 * `npm run dev` keeps working out of the box.
 */
const DEV_FALLBACK = "http://localhost:8000/api";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || DEV_FALLBACK;

export const SERVER_API_BASE_URL =
  process.env.API_INTERNAL_URL || API_BASE_URL;

/** Public origin of this site, for canonical URLs, sitemap and Open Graph. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).replace(/\/$/, "");
