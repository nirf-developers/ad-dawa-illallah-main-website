import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/config";

// Private app areas (behind login) are kept out of search engines.
const APP_PATHS = [
  "/dashboard",
  "/course-content",
  "/assignments",
  "/results",
  "/courses",
  "/course-offerings",
  "/enrollments",
  "/routine-planner",
  "/attendance",
  "/assessments",
  "/academic-terms",
  "/institutions",
  "/departments",
  "/branches",
  "/public-courses",
  "/news-management",
  "/activities",
  "/form-responses",
  "/fund-management",
  "/user-management",
  "/roles",
  "/permissions",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: routing.locales.flatMap((l) => APP_PATHS.map((p) => `/${l}${p}`)),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
