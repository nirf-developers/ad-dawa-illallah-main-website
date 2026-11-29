'use client';

import { useTranslations } from 'next-intl';
import { CountUp, Reveal } from './motion';

export default function ImpactSection() {
    const t = useTranslations('impact');

    const stats = [
        { value: 15, suffix: '+', label: t('years') },
        { value: 12000, suffix: '+', label: t('students') },
        { value: 5, suffix: '', label: t('branches') },
        { value: 300, suffix: '+', label: t('programs') },
    ];

    return (
        <section className="bg-tertiary dark:bg-[hsl(104,60%,10%)] text-white py-20 md:py-28">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <Reveal className="max-w-2xl mb-14 md:mb-20">
                    <h2 className="font-display text-[clamp(1.75rem,3.5vw,2.75rem)] leading-snug mb-5">
                        {t('title')}
                    </h2>
                    <p className="text-white/75 text-base md:text-lg leading-relaxed">
                        {t('desc')}
                    </p>
                </Reveal>

                <Reveal delay={0.1}>
                    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-y-12 gap-x-8">
                        {stats.map((stat, i) => (
                            <div
                                key={stat.label}
                                className={`lg:px-8 ${i > 0 ? 'lg:border-l lg:border-white/15' : ''} ${
                                    i === 0 ? 'lg:pl-0' : ''
                                }`}
                            >
                                <dd className="font-display text-4xl md:text-5xl leading-none mb-3">
                                    <CountUp value={stat.value} suffix={stat.suffix} />
                                </dd>
                                <dt className="text-sm md:text-base text-white/70">{stat.label}</dt>
                            </div>
                        ))}
                    </dl>
                </Reveal>
            </div>
        </section>
    );
}
