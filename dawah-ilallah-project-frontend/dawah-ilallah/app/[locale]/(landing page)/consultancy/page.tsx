import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import PageHeader from "@/components/landing/page-header";
import { Stagger, StaggerItem } from "@/components/landing/motion";

export default async function ConsultancyPage() {
  const t = await getTranslations("consultancy_page");

  const forms = [
    {
      id: "ar_risalah",
      title: t("ar_risalah_title"),
      description: t("ar_risalah_desc"),
      image: "/images/img-1.jpg",
      href: "/consultancy/ar-risalah",
    },
    {
      id: "aqeeda_sharia",
      title: t("aqeeda_sharia_title"),
      description: t("aqeeda_sharia_desc"),
      image: "/images/img-2.jpg",
      href: "/consultancy/aqeeda-sharia",
    },
    {
      id: "other",
      title: t("other_consultancy_title"),
      description: t("other_consultancy_desc"),
      image: "/images/img-3.jpg",
      href: "/consultancy/other",
    },
  ];

  return (
    <div className="min-h-screen">
      <PageHeader title={t("title")} lede={t("desc")} image="/images/img-2.jpg" />

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
          {forms.map((form) => (
            <StaggerItem key={form.id} className="h-full">
              <article className="group bg-card border border-border rounded-2xl overflow-hidden h-full flex flex-col transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)]">
                <div className="relative h-48 overflow-hidden">
                  <Image
                    src={form.image}
                    alt={form.title}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-6 flex flex-col flex-1">
                  <h2 className="font-display text-xl md:text-2xl text-foreground mb-3 line-clamp-2">
                    {form.title}
                  </h2>
                  <p className="text-muted-foreground text-sm md:text-base leading-relaxed line-clamp-3 flex-1 mb-6">
                    {form.description}
                  </p>
                  <Button
                    asChild
                    className="w-full rounded-full transition-all duration-200 hover:shadow-md active:scale-[0.98]"
                  >
                    <Link href={form.href as any}>{t("register")}</Link>
                  </Button>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </main>
    </div>
  );
}
