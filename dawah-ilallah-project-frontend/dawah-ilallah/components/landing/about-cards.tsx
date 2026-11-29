'use client';

import { ArrowRight, Users, BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Stagger, StaggerItem } from './motion';

export default function AboutCards() {
    const t = useTranslations('about');

    const pathways = [
        {
            icon: Users,
            title: t('join_title'),
            desc: t('join_desc'),
            cta: t('join_btn'),
            href: '/join-us',
        },
        {
            icon: BookOpen,
            title: t('explore_title'),
            desc: t('explore_desc'),
            cta: t('explore_btn'),
            href: '/course',
        },
    ];

    return (
        <section className="bg-muted/60 py-16 md:py-24">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <Stagger className="grid md:grid-cols-2 gap-5 md:gap-6">
                    {pathways.map((pathway) => (
                        <StaggerItem key={pathway.title}>
                            <Link
                                href={pathway.href as any}
                                className="group relative block h-full bg-card border border-border rounded-2xl p-8 md:p-10 transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)] hover:-translate-y-0.5"
                            >
                                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-tertiary dark:text-primary mb-6 transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                                    <pathway.icon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                                </div>
                                <h3 className="font-display text-2xl md:text-[1.75rem] text-foreground mb-4">
                                    {pathway.title}
                                </h3>
                                <p className="text-muted-foreground leading-relaxed text-sm md:text-base mb-8 max-w-md">
                                    {pathway.desc}
                                </p>
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-tertiary dark:text-primary">
                                    {pathway.cta}
                                    <ArrowRight
                                        className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1"
                                        aria-hidden
                                    />
                                </span>
                            </Link>
                        </StaggerItem>
                    ))}
                </Stagger>
            </div>
        </section>
    );
}
