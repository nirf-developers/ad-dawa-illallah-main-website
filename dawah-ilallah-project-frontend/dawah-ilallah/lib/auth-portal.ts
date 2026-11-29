export type LoginPortal = "academic" | "staff";

export const STAFF_LOGIN_PATH = "/mihwar7k2m";
const PORTAL_COOKIE = "emaktab_portal";

// This cookie only selects a login screen. It never grants access.
export function rememberLoginPortal(portal: LoginPortal) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${PORTAL_COOKIE}=${portal}; Path=/; Max-Age=2592000; SameSite=Lax${secure}`;
}

export function rememberedLoginPortal(): LoginPortal {
  if (typeof document === "undefined") return "academic";
  const hint = document.cookie.split("; ").find((part) => part.startsWith(`${PORTAL_COOKIE}=`));
  return hint === `${PORTAL_COOKIE}=staff` ? "staff" : "academic";
}

export function loginPathForPortal(portal: LoginPortal): string {
  return portal === "staff" ? STAFF_LOGIN_PATH : "/login";
}
