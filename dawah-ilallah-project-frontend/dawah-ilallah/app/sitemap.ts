import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { SERVER_API_BASE_URL, SITE_URL } from "@/lib/config";

export const revalidate = 3600;

const STATIC_PATHS = [
  "",
  "/about-us",
  "/course",
  "/news-page",
  "/consultancy",
  "/consultancy/aqeeda-sharia",
  "/consultancy/ar-risalah",
  "/consultancy/other",
  "/join-us",
  "/join-us/al-itisam",
  "/join-us/khutba",
  "/join-us/mosque-course",
  "/join-us/program",
  "/join-us/quran-deen-course",
];

type Row = { id: number; updated_at?: string };

async function publishedIds(path: string): Promise<Row[]> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}?page_size=200`, { next: { revalidate } });
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data) ? data : data?.results ?? []) as Row[];
  } catch {
    // The sitemap must never fail the build because the API is unreachable.
    return [];
  }
}

function entry(path: string, lastModified?: string): MetadataRoute.Sitemap[number] {
  return {
    url: `${SITE_URL}/${routing.defaultLocale}${path}`,
    lastModified: lastModified ? new Date(lastModified) : undefined,
    alternates: {
      languages: Object.fromEntries(routing.locales.map((l) => [l, `${SITE_URL}/${l}${path}`])),
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [courses, news] = await Promise.all([publishedIds("/public-courses/"), publishedIds("/news/")]);
  return [
    ...STATIC_PATHS.map((p) => entry(p)),
    ...courses.map((c) => entry(`/course/${c.id}`, c.updated_at)),
    ...news.map((n) => entry(`/news-page/${n.id}`, n.updated_at)),
  ];
}
