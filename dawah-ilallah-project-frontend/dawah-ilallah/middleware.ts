import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { STAFF_LOGIN_PATH } from "./lib/auth-portal";

const intlMiddleware = createMiddleware(routing);

/**
 * Deny-by-default: every route is treated as protected unless it belongs to
 * the public site below. New dashboard pages are therefore gated without
 * anyone having to remember to list them here. Matching is per path
 * segment, so "/course" does not make "/course-content" public.
 */
const PUBLIC_PREFIXES = [
  "/about-us",
  "/consultancy",
  "/join-us",
  "/course",
  "/news-page",
  "/login",
  STAFF_LOGIN_PATH,
  "/create-account",
  "/forgot-password",
  "/reset-password",
  "/verify",
];

function getLocaleFromPathname(pathname: string) {
  const seg = pathname.split("/")[1] ?? "";
  return routing.locales.some((locale) => locale === seg) ? seg : routing.defaultLocale;
}

function stripLocale(pathname: string) {
  const seg = pathname.split("/")[1] ?? "";
  if (routing.locales.some((locale) => locale === seg)) {
    return pathname.replace(`/${seg}`, "") || "/";
  }
  return pathname;
}

function isProtected(pathname: string) {
  const p = stripLocale(pathname);
  if (p === "/") return false;
  return !PUBLIC_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}

function isAuthPage(pathname: string) {
  const p = stripLocale(pathname);
  return (
    p === "/login" ||
    p.startsWith("/login/") ||
    p === STAFF_LOGIN_PATH ||
    p.startsWith(`${STAFF_LOGIN_PATH}/`) ||
    p === "/create-account" ||
    p.startsWith("/create-account/")
  );
}

export default function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Auth gate (UX hint only, NOT a security control): `dawah_auth` is a
  // non-HttpOnly flag cookie set by the Django API on login/refresh and
  // cleared on logout, purely so this middleware can redirect logged-out
  // users away from protected routes without a network round-trip.
  // The actual authorization is enforced server-side by the API via the
  // HttpOnly JWT (`access_token`), which this middleware can never read
  // because it is HttpOnly and scoped to the API's own host. Never treat
  // the presence of `dawah_auth` as proof of a valid session.
  if (isProtected(pathname) && !isAuthPage(pathname)) {
    const authFlag = req.cookies.get("dawah_auth")?.value;

    if (!authFlag) {
      const locale = getLocaleFromPathname(pathname);
      const url = req.nextUrl.clone();
      const loginPath = req.cookies.get("emaktab_portal")?.value === "staff"
        ? STAFF_LOGIN_PATH
        : "/login";
      url.pathname = `/${locale}${loginPath}`;
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  // Always run next-intl middleware (locale routing, etc.)
  return intlMiddleware(req);
}

export const config = {
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
