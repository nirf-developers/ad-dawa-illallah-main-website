'use client';

import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Reveal, Stagger, StaggerItem } from './motion';

export default function EventsSection() {
    const t = useTranslations('events');

    const events = [
        {
            id: 'quran_course',
            schedule: t('e1_schedule'),
            title: t('e1_title'),
            place: t('e1_place'),
            href: '/join-us/quran-deen-course',
        },
        {
            id: 'khutba',
            schedule: t('e2_schedule'),
            title: t('e2_title'),
            place: t('e2_place'),
            href: '/join-us/khutba',
        },
        {
            id: 'seminar',
            schedule: t('e3_schedule'),
            title: t('e3_title'),
            place: t('e3_place'),
            href: '/join-us/program',
        },
    ];

    return (
        <section className="py-16 md:py-24">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <Reveal className="mb-10 md:mb-14 flex flex-wrap items-end justify-between gap-4">
                    <div className="max-w-2xl">
                        <h2 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary mb-4">
                            {t('title')}
                        </h2>
                        <p className="text-muted-foreground text-base md:text-lg leading-relaxed">
                            {t('desc')}
                        </p>
                    </div>
                </Reveal>

                <Stagger className="divide-y divide-border border-y border-border">
                    {events.map((event) => (
                        <StaggerItem key={event.id}>
                            <Link
                                href={event.href as any}
                                className="group grid grid-cols-1 md:grid-cols-[220px_1fr_auto] items-center gap-3 md:gap-8 py-6 md:py-8 transition-colors duration-200 hover:bg-muted/50 md:px-4 md:-mx-4 rounded-lg"
                            >
                                <span className="inline-flex items-center gap-2 text-sm font-medium text-tertiary dark:text-primary">
                                    <CalendarDays className="w-4 h-4 shrink-0" aria-hidden />
                                    {event.schedule}
                                </span>
                                <span>
                                    <span className="block font-display text-xl md:text-2xl text-foreground mb-1 transition-colors duration-200 group-hover:text-tertiary dark:group-hover:text-primary">
                                        {event.title}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden />
                                        {event.place}
                                    </span>
                                </span>
                                <span className="hidden md:inline-flex items-center justify-center w-10 h-10 rounded-full border border-border text-muted-foreground transition-all duration-300 group-hover:bg-primary group-hover:border-primary group-hover:text-primary-foreground">
                                    <ArrowUpRight className="w-4 h-4" aria-hidden />
                                </span>
                            </Link>
                        </StaggerItem>
                    ))}
                </Stagger>
            </div>
        </section>
    );
}
