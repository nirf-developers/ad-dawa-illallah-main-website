'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { Reveal } from './motion';

export default function DonateCta() {
    const t = useTranslations('donate');

    return (
        <section className="relative overflow-hidden">
            <Image
                src="/images/img-3.jpg"
                alt=""
                fill
                sizes="100vw"
                className="object-cover"
                aria-hidden
            />
            <div className="absolute inset-0 bg-[hsl(104,80%,10%)]/85" />

            <div className="relative max-w-4xl mx-auto px-4 md:px-6 py-20 md:py-28 text-center text-white">
                <Reveal>
                    <p className="font-arabic text-xl md:text-2xl text-white/85 mb-6" lang="ar" dir="rtl">
                        مَّن ذَا ٱلَّذِى يُقْرِضُ ٱللَّهَ قَرْضًا حَسَنًا
                    </p>
                    <h2 className="font-display text-[clamp(1.85rem,4vw,3rem)] leading-snug mb-5">
                        {t('title')}
                    </h2>
                    <p className="text-white/80 text-base md:text-lg leading-relaxed max-w-2xl mx-auto mb-10">
                        {t('desc')}
                    </p>
                    <div className="flex flex-wrap justify-center items-center gap-4">
                        <Button
                            asChild
                            size="lg"
                            className="rounded-full px-8 h-12 text-base bg-white text-tertiary hover:bg-white/90 transition-all duration-200 hover:shadow-lg active:scale-[0.98]"
                        >
                            <Link href="/join-us">{t('cta')}</Link>
                        </Button>
                        <Button
                            asChild
                            size="lg"
                            variant="outline"
                            className="rounded-full px-8 h-12 text-base bg-transparent border-white/40 text-white hover:bg-white/10 hover:text-white hover:border-white/70 transition-all duration-200 active:scale-[0.98]"
                        >
                            <Link href="/about-us">{t('secondary_cta')}</Link>
                        </Button>
                    </div>
                </Reveal>
            </div>
        </section>
    );
}
