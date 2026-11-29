import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { Calendar, Tag, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTranslations } from "next-intl/server";
import { SERVER_API_BASE_URL } from "@/lib/config";

interface NewsDetailProps {
  params: Promise<{
    locale: string;
    id: string;
  }>;
}

const getNewsData = cache(async (id: string) => {
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}/news/${id}/`, {
      cache: "no-store",
    });
    if (!res.ok) {
      if (res.status !== 404) {
        console.error(
          `[news detail] Failed to fetch news ${id} from ${SERVER_API_BASE_URL}: HTTP ${res.status}`
        );
      }
      return null;
    }
    return await res.json();
  } catch (error) {
    console.error(
      `[news detail] Failed to reach backend at ${SERVER_API_BASE_URL} (check NEXT_PUBLIC_API_URL / API_INTERNAL_URL):`,
      error
    );
    return null;
  }
});

export async function generateMetadata({ params }: NewsDetailProps): Promise<Metadata> {
  const { locale, id } = await params;
  const item = await getNewsData(id);
  if (!item) return {};
  const plain = String(item.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const description = plain.length > 160 ? `${plain.slice(0, 157)}…` : plain || undefined;
  const image = item.cover_pic || undefined;
  return {
    title: item.title,
    description,
    alternates: { canonical: `/${locale}/news-page/${id}` },
    openGraph: {
      title: item.title,
      description,
      type: "article",
      images: image ? [{ url: image }] : undefined,
    },
  };
}

export default async function NewsDetailPage({ params }: NewsDetailProps) {
  // Next.js 15+ / 16: params is a Promise and must be awaited
  const { id, locale } = await params;
  const t = await getTranslations("news_page");
  const article = await getNewsData(id);

  if (!article) {
    notFound();
  }

  const renderFormattedText = (text?: string) => {
    if (!text)
      return (
        <p className="text-muted-foreground italic">Information not available.</p>
      );
    return text.split("\n").map((para, index) => {
      const trimmed = para.trim();
      if (!trimmed) return null;
      if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
        return (
          <li
            key={index}
            className="ml-4 list-disc text-foreground mb-2 leading-relaxed"
          >
            {trimmed.substring(1).trim()}
          </li>
        );
      }
      return (
        <p key={index} className="text-foreground mb-4 leading-relaxed text-lg">
          {trimmed}
        </p>
      );
    });
  };

  const articleDate = new Date(article.date || article.created_at || new Date());
  const formattedDate = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(articleDate);

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Banner / Header */}
      <div className="relative h-[340px] md:h-[440px] w-full overflow-hidden">
        <Image
          src={article.cover_pic || "/images/img-1.jpg"}
          alt={article.title}
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end container mx-auto px-4 md:px-10 pb-12">
          <div className="flex flex-wrap items-center gap-3 mb-4 text-white/90">
            <span className="flex items-center gap-1.5 text-xs md:text-sm font-semibold bg-primary/90 px-3 py-1 rounded-full text-primary-foreground shadow-sm">
              <Tag className="w-3.5 h-3.5" />
              {article.category || "News"}
            </span>
            <span className="flex items-center gap-1.5 text-xs md:text-sm font-medium bg-black/50 px-3 py-1 rounded-full backdrop-blur-md">
              <Calendar className="w-3.5 h-3.5" />
              {formattedDate}
            </span>
          </div>
          <h1 className="font-display text-[clamp(1.85rem,4.5vw,3.5rem)] text-white max-w-4xl leading-tight">
            {article.title}
          </h1>
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 md:px-10 py-12">
        <div className="max-w-4xl mx-auto bg-card rounded-2xl shadow-sm border border-border p-6 md:p-12 md:-mt-24 relative z-10">
          <Button
            variant="ghost"
            asChild
            className="mb-8 -ml-4 text-muted-foreground hover:text-foreground"
          >
            <Link href="/news-page">
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("back")}
            </Link>
          </Button>

          <div className="prose prose-lg dark:prose-invert max-w-none">
            {renderFormattedText(article.content || article.description)}
          </div>
        </div>
      </main>
    </div>
  );
}
