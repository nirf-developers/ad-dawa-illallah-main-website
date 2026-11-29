"use client";

import { Award, BarChart3, Calendar, CheckCircle2, ChevronRight, Clock, Globe, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Link } from "@/i18n/navigation";
import type { ListingDetail } from "@/lib/api/catalog";
import { CourseReviews } from "@/components/engagement/course-reviews";
import { formatDate, levelKey } from "./format";
import { PriceTag } from "./price-tag";
import { safeImageSrc } from "@/lib/utils";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-28">
      <h2 id={id} className="mb-5 font-display text-2xl text-foreground md:text-3xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function FormattedText({ text }: { text: string }) {
  const blocks = text.split("\n").map((s) => s.trim()).filter(Boolean);
  return (
    <div className="space-y-3 leading-relaxed text-muted-foreground">
      {blocks.map((line, i) =>
        /^[-*•]/.test(line) ? (
          <p key={i} className="flex gap-2">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
            <span>{line.replace(/^[-*•]\s*/, "")}</span>
          </p>
        ) : (
          <p key={i}>{line}</p>
        )
      )}
    </div>
  );
}

export function CourseLanding({ listing }: { listing: ListingDetail }) {
  const t = useTranslations("catalog.detail");
  const tl = useTranslations("catalog.levels");
  const tc = useTranslations("catalog.common");
  const locale = useLocale();
  const lk = levelKey(listing.level);
  const openBatches = listing.batches.filter((b) => !b.is_full);
  const canEnroll = listing.enrollment_open && openBatches.length > 0;
  const enrollHref = `/course/${listing.slug}/enroll`;

  const cta = canEnroll ? (
    <Button asChild size="lg" className="w-full rounded-full text-base font-semibold active:scale-[0.98]">
      <Link href={enrollHref}>{listing.is_free ? t("enroll_free") : t("enroll_now")}</Link>
    </Button>
  ) : (
    <Button size="lg" className="w-full rounded-full text-base" disabled>
      {!listing.enrollment_open ? t("enrollment_closed") : listing.batches.length === 0 ? t("no_batches") : t("batches_full")}
    </Button>
  );

  type Fact = { icon: React.ReactNode; label: string; value: string };
  const facts: Fact[] = ([
    listing.duration ? { icon: <Clock className="size-4" aria-hidden />, label: t("duration"), value: listing.duration } : null,
    lk ? { icon: <BarChart3 className="size-4" aria-hidden />, label: t("level"), value: tl(lk) } : null,
    listing.language ? { icon: <Globe className="size-4" aria-hidden />, label: t("language"), value: listing.language } : null,
    listing.next_start_date
      ? { icon: <Calendar className="size-4" aria-hidden />, label: t("next_start"), value: formatDate(listing.next_start_date, locale) }
      : null,
  ] as (Fact | null)[]).filter((f): f is Fact => f !== null);

  return (
    <div className="min-h-screen bg-background pb-24 text-foreground lg:pb-20">
      <section className="border-b border-border bg-muted/60">
        <div className="mx-auto max-w-7xl px-4 pb-14 pt-32 md:px-6 md:pt-40">
          <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
            <div className="space-y-6">
              <nav aria-label={t("breadcrumb")} className="flex items-center gap-1 text-sm text-muted-foreground">
                <Link href="/course" className="transition-colors hover:text-foreground">{t("courses")}</Link>
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
                <span className="max-w-xs truncate font-medium text-foreground">{listing.title}</span>
              </nav>

              {listing.category ? (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-tertiary dark:text-primary">
                  {listing.category}
                </span>
              ) : null}

              <h1 className="font-display text-[clamp(1.85rem,4vw,3rem)] leading-tight">{listing.title}</h1>
              {listing.headline ? (
                <p className="max-w-[65ch] text-base leading-relaxed text-muted-foreground md:text-lg">{listing.headline}</p>
              ) : null}

              {facts.length > 0 ? (
                <dl className="flex flex-wrap gap-x-10 gap-y-4 pt-2">
                  {facts.map((f) => (
                    <div key={f.label}>
                      <dt className="mb-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <span className="text-tertiary dark:text-primary">{f.icon}</span>
                        {f.label}
                      </dt>
                      <dd className="text-sm font-semibold text-foreground">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>

            <aside className="hidden lg:block" aria-label={t("enroll_box")}>
              <div className="sticky top-28 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_-36px_hsl(104_100%_19%/0.45)]">
                {listing.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={listing.thumbnail} alt="" className="h-48 w-full object-cover" />
                ) : null}
                <div className="space-y-5 p-6">
                  <div>
                    <PriceTag listing={listing} size="lg" />
                    {!listing.is_free ? <p className="mt-1 text-xs text-muted-foreground">{t("manual_payment_note")}</p> : null}
                  </div>
                  {cta}
                  <ul className="space-y-2.5 text-sm text-muted-foreground">
                    {listing.seats_left !== null && canEnroll ? (
                      <li className="flex items-center gap-2">
                        <Users className="size-4 text-tertiary dark:text-primary" aria-hidden />
                        {t("seats_left", { count: listing.seats_left })}
                      </li>
                    ) : null}
                    {listing.requires_approval ? (
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="size-4 text-tertiary dark:text-primary" aria-hidden />
                        {t("reviewed_by_team")}
                      </li>
                    ) : null}
                    <li className="flex items-center gap-2">
                      <Award className="size-4 text-tertiary dark:text-primary" aria-hidden />
                      {t("certificate_on_completion")}
                    </li>
                  </ul>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
        <div className="max-w-3xl space-y-14">
          {listing.description ? (
            <Section id="about" title={t("about")}>
              <FormattedText text={listing.description} />
            </Section>
          ) : null}

          {listing.outcomes.length > 0 ? (
            <Section id="outcomes" title={t("outcomes")}>
              <ul className="grid gap-3 sm:grid-cols-2">
                {listing.outcomes.map((o, i) => (
                  <li key={i} className="flex gap-3 rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {listing.outline.length > 0 ? (
            <Section id="outline" title={t("outline")}>
              <Accordion type="multiple" className="rounded-xl border border-border bg-card px-4">
                {listing.outline.map((m, i) => (
                  <AccordionItem key={m.id} value={String(m.id)}>
                    <AccordionTrigger className="text-start">
                      <span className="flex items-baseline gap-3">
                        <span className="text-sm tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                        <span className="font-medium">{m.title}</span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      {m.description ? <p className="mb-3 text-sm text-muted-foreground">{m.description}</p> : null}
                      {m.lessons.length > 0 ? (
                        <ul className="space-y-1.5 text-sm text-muted-foreground">
                          {m.lessons.map((l, j) => (
                            <li key={j} className="flex gap-2">
                              <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                              {l}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Section>
          ) : listing.syllabus ? (
            <Section id="syllabus" title={t("syllabus")}>
              <FormattedText text={listing.syllabus} />
            </Section>
          ) : null}

          {listing.requirements.length > 0 ? (
            <Section id="requirements" title={t("requirements")}>
              <ul className="space-y-2 text-muted-foreground">
                {listing.requirements.map((r, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    {r}
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {listing.instructors.length > 0 ? (
            <Section id="instructors" title={t("instructors")}>
              <ul className="grid gap-4 sm:grid-cols-2">
                {listing.instructors.map((p) => (
                  <li key={p.id} className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
                    {safeImageSrc(p.photo) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={safeImageSrc(p.photo)} alt="" className="size-14 rounded-full object-cover" />
                    ) : (
                      <span className="flex size-14 items-center justify-center rounded-full bg-accent text-lg font-semibold text-accent-foreground" aria-hidden>
                        {initials(p.name)}
                      </span>
                    )}
                    <span className="font-medium">{p.name}</span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section id="batches" title={t("batches")}>
            {listing.batches.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">{t("no_batches")}</p>
            ) : (
              <ul className="space-y-3">
                {listing.batches.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
                    <div>
                      <p className="font-medium">
                        {b.term}
                        {b.section_code ? ` · ${b.section_code}` : ""}
                      </p>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {b.start_date ? t("starts", { date: formatDate(b.start_date, locale) }) : t("start_tbd")}
                        {b.end_date ? ` · ${t("ends", { date: formatDate(b.end_date, locale) })}` : ""}
                        {` · ${tc(`mode.${b.mode}`)}`}
                      </p>
                    </div>
                    <span
                      className={
                        b.is_full
                          ? "rounded-full bg-destructive-soft px-2.5 py-1 text-xs font-medium text-destructive"
                          : "rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
                      }
                    >
                      {b.is_full ? t("full") : b.seats_left === null ? t("seats_open") : t("seats_left", { count: b.seats_left })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {listing.faqs.length > 0 ? (
            <Section id="faq" title={t("faq")}>
              <Accordion type="single" collapsible className="rounded-xl border border-border bg-card px-4">
                {listing.faqs.map((f, i) => (
                  <AccordionItem key={i} value={`faq-${i}`}>
                    <AccordionTrigger className="text-start font-medium">{f.q}</AccordionTrigger>
                    <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Section>
          ) : null}

          <Section id="reviews" title={t("reviews")}>
            <CourseReviews courseId={listing.course} />
          </Section>
        </div>
      </main>

      {/* Mobile enroll bar: the price box is hidden below lg, so the CTA stays reachable. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-4">
          <PriceTag listing={listing} className="shrink-0" />
          <div className="flex-1">{cta}</div>
        </div>
      </div>
    </div>
  );
}
