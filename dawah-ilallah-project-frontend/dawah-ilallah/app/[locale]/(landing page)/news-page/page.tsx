import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import PageHeader from "@/components/landing/page-header";
import { Stagger, StaggerItem } from "@/components/landing/motion";
import { SERVER_API_BASE_URL } from "@/lib/config";

export default async function NewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("news_page");

  // Fetch published news from backend
  let apiArticles: any[] = [];
  try {
    const res = await fetch(`${SERVER_API_BASE_URL}/news/`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      apiArticles = Array.isArray(data) ? data : (data.results || []);
    } else {
      console.error(
        `[news] Failed to fetch news from ${SERVER_API_BASE_URL}: HTTP ${res.status}`
      );
    }
  } catch (error) {
    console.error(
      `[news] Failed to reach backend at ${SERVER_API_BASE_URL} (check NEXT_PUBLIC_API_URL / API_INTERNAL_URL):`,
      error
    );
  }

  const newsArticles = apiArticles.map((art) => ({
    id: art.id,
    title: art.title,
    date: new Date(art.date || art.created_at || new Date()),
    image: art.cover_pic || "/images/img-1.jpg",
    description: art.content || "",
    category: art.category || t("category.announcements"),
  }));

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  };

  return (
    <div className="min-h-screen">
      <PageHeader title={t("title")} lede={t("desc")} image="/images/img-5.jpg" />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-16 md:py-24">
        {newsArticles.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            {t("no_news") || "No news articles found."}
          </div>
        ) : (
          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {newsArticles.map((article) => (
              <StaggerItem key={article.id} className="h-full">
                <Link
                  href={`/news-page/${article.id}`}
                  className="group block h-full bg-card border border-border rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)] hover:-translate-y-1"
                >
                  <div className="relative h-48 overflow-hidden">
                    <Image
                      src={article.image}
                      alt={article.title}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="text-xs font-semibold text-tertiary dark:text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                        {article.category}
                      </span>
                      <time className="text-xs text-muted-foreground shrink-0">
                        {formatDate(article.date)}
                      </time>
                    </div>
                    <h2 className="font-display text-xl md:text-2xl text-foreground mb-3 line-clamp-2 transition-colors duration-200 group-hover:text-tertiary dark:group-hover:text-primary">
                      {article.title}
                    </h2>
                    <p className="text-muted-foreground text-sm md:text-base leading-relaxed line-clamp-3">
                      {article.description}
                    </p>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </main>
    </div>
  );
}
