import { getTranslations } from "next-intl/server";
import Image from "next/image";
import PageHeader from "@/components/landing/page-header";
import { Reveal, Stagger, StaggerItem } from "@/components/landing/motion";

export default async function AboutUsPage() {
  const t = await getTranslations("about_page");

  const activities = [
    {
      id: 1,
      image: "/images/img-1.jpg",
      headline: t("act1_title"),
      description: t("act1_desc"),
    },
    {
      id: 2,
      image: "/images/img-2.jpg",
      headline: t("act2_title"),
      description: t("act2_desc"),
    },
    {
      id: 3,
      image: "/images/img-3.jpg",
      headline: t("act3_title"),
      description: t("act3_desc"),
    },
    {
      id: 4,
      image: "/images/img-4.jpg",
      headline: t("act4_title"),
      description: t("act4_desc"),
    },
    {
      id: 5,
      image: "/images/img-5.jpg",
      headline: t("act5_title"),
      description: t("act5_desc"),
    },
  ];

  return (
    <div className="min-h-screen">
      <PageHeader title={t("title")} image="/images/img-1.jpg" />

      {/* Story */}
      <section className="max-w-7xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <div className="grid lg:grid-cols-[1fr_380px] gap-12 lg:gap-16 items-start">
          <Reveal>
            <div className="max-w-[68ch] space-y-6 text-base md:text-lg text-foreground/80 leading-relaxed">
              <p className="font-display text-xl md:text-2xl text-foreground leading-relaxed">
                {t("p1")}
              </p>
              <p>{t("p2")}</p>
              <p>{t("p3")}</p>
              <p>{t("p4")}</p>
            </div>
          </Reveal>
          <Reveal delay={0.15} className="hidden lg:block">
            <div className="relative rounded-2xl overflow-hidden aspect-[3/4]">
              <Image
                src="/images/img-2.jpg"
                alt={t("title")}
                fill
                sizes="380px"
                className="object-cover"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Activities */}
      <section className="bg-muted/60 py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <Reveal className="mb-10 md:mb-14">
            <h2 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary">
              {t("activities_title")}
            </h2>
          </Reveal>

          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {activities.map((activity) => (
              <StaggerItem key={activity.id} className="h-full">
                <article className="group bg-card border border-border rounded-2xl overflow-hidden h-full flex flex-col transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)]">
                  <div className="relative h-48 overflow-hidden">
                    <Image
                      src={activity.image}
                      alt={activity.headline}
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      className="object-cover group-hover:scale-[1.04] transition-transform duration-700 ease-out"
                    />
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <h3 className="font-display text-xl md:text-2xl text-foreground mb-3 line-clamp-2">
                      {activity.headline}
                    </h3>
                    <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                      {activity.description}
                    </p>
                  </div>
                </article>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    </div>
  );
}
