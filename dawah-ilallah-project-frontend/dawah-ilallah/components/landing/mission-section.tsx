'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, HeartHandshake, Users } from 'lucide-react';
import { Reveal, Stagger, StaggerItem } from './motion';

export default function MissionSection() {
    const t = useTranslations('mission');

    const values = [
        { icon: BookOpen, title: t('v1_title'), desc: t('v1_desc') },
        { icon: HeartHandshake, title: t('v2_title'), desc: t('v2_desc') },
        { icon: Users, title: t('v3_title'), desc: t('v3_desc') },
    ];

    return (
        <section className="py-20 md:py-28">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                {/* Statement */}
                <Reveal className="max-w-3xl mx-auto text-center mb-16 md:mb-24">
                    <p
                        lang="ar"
                        dir="rtl"
                        className="font-arabic text-2xl md:text-3xl text-tertiary dark:text-primary mb-6 leading-relaxed"
                    >
                        ٱدْعُ إِلَىٰ سَبِيلِ رَبِّكَ بِٱلْحِكْمَةِ وَٱلْمَوْعِظَةِ ٱلْحَسَنَةِ
                    </p>
                    <h2 className="font-display text-[clamp(1.75rem,3.5vw,2.75rem)] leading-snug text-foreground mb-5">
                        {t('title')}
                    </h2>
                    <p className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
                        {t('desc')}
                    </p>
                </Reveal>

                {/* Values: open typographic columns, no cards */}
                <Stagger className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-10 max-w-5xl mx-auto">
                    {values.map((value) => (
                        <StaggerItem key={value.title} className="text-center md:text-left">
                            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-tertiary dark:text-primary mb-5">
                                <value.icon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
                            </div>
                            <h3 className="font-display text-xl md:text-2xl text-foreground mb-3">
                                {value.title}
                            </h3>
                            <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                                {value.desc}
                            </p>
                        </StaggerItem>
                    ))}
                </Stagger>
            </div>
        </section>
    );
}
