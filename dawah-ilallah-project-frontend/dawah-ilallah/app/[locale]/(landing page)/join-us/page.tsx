import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import PageHeader from "@/components/landing/page-header";
import { Stagger, StaggerItem } from "@/components/landing/motion";

export default async function JoinUsPage() {
  const tHome = await getTranslations("join_page");
  const t = await getTranslations("consultancy_page");
  const tF = await getTranslations("forms");

  const forms = [
    {
      id: "al_itisam",
      title: tF("al_itisam.title"),
      description: tF("al_itisam.desc"),
      image: "/images/img-1.jpg",
      href: "/join-us/al-itisam",
    },
    {
      id: "khutba",
      title: tF("khutba.title"),
      description: tF("khutba.desc"),
      image: "/images/img-2.jpg",
      href: "/join-us/khutba",
    },
    {
      id: "mosque_course",
      title: tF("mosque_course.title"),
      description: tF("mosque_course.desc"),
      image: "/images/img-3.jpg",
      href: "/join-us/mosque-course",
    },
    {
      id: "program",
      title: tF("program.title"),
      description: tF("program.desc"),
      image: "/images/img-4.jpg",
      href: "/join-us/program",
    },
    {
      id: "quran_deen",
      title: tF("quran_deen.title"),
      description: tF("quran_deen.desc"),
      image: "/images/img-5.jpg",
      href: "/join-us/quran-deen-course",
    },
  ];

  return (
    <div className="min-h-screen">
      <PageHeader title={tHome("title")} lede={t("desc")} image="/images/img-4.jpg" />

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
