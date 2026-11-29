import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";

import { redirect } from "@/i18n/navigation";
import { SERVER_API_BASE_URL } from "@/lib/config";
import type { ListingDetail, Listing } from "@/lib/api/catalog";
import { CourseLanding } from "@/components/catalog/course-landing";
import { LegacyCourseView, type LegacyCourse } from "@/components/catalog/legacy-course";

interface CourseDetailProps {
  params: Promise<{ locale: string; id: string }>;
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}${path}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (error) {
    console.error(`[course detail] Failed to reach backend at ${SERVER_API_BASE_URL}:`, error);
    return null;
  }
}

const getListing = cache((slug: string) => getJson<ListingDetail>(`/catalog/listings/${encodeURIComponent(slug)}/`));
const getLegacy = cache((id: string) => getJson<LegacyCourse>(`/public-courses/${encodeURIComponent(id)}/`));

/** Old links use the website-course id; send them to the listing that replaced it. */
async function listingSlugForLegacyId(id: string): Promise<string | null> {
  const data = await getJson<{ results?: Listing[] } | Listing[]>(`/catalog/listings/?public_course=${encodeURIComponent(id)}`);
  const rows = Array.isArray(data) ? data : data?.results ?? [];
  return rows[0]?.slug ?? null;
}

export async function generateMetadata({ params }: CourseDetailProps): Promise<Metadata> {
  const { locale, id } = await params;
  const isLegacyId = /^\d+$/.test(id);
  const item = isLegacyId ? await getLegacy(id) : await getListing(id);
  if (!item) return {};
  const raw = "headline" in item && item.headline ? item.headline : item.description ?? "";
  const plain = String(raw).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const description = plain.length > 160 ? `${plain.slice(0, 157)}…` : plain || undefined;
  const image = ("thumbnail" in item ? item.thumbnail : (item as LegacyCourse).thumbnail_url) || undefined;
  return {
    title: item.title,
    description,
    alternates: { canonical: `/${locale}/course/${id}` },
    openGraph: { title: item.title, description, type: "website", images: image ? [{ url: image }] : undefined },
  };
}

export default async function CourseDetailPage({ params }: CourseDetailProps) {
  const { id, locale } = await params;

  if (/^\d+$/.test(id)) {
    const slug = await listingSlugForLegacyId(id);
    if (slug) redirect({ href: `/course/${slug}`, locale });
    const legacy = await getLegacy(id);
    if (!legacy) notFound();
    return <LegacyCourseView course={legacy} />;
  }

  const listing = await getListing(id);
  if (!listing) notFound();
  return <CourseLanding listing={listing} />;
}
