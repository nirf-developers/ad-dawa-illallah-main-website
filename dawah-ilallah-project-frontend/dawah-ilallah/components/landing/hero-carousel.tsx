'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useReducedMotion, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

const IMAGES = ['img-1.jpg', 'img-2.jpg', 'img-3.jpg', 'img-4.jpg', 'img-5.jpg'];
const SLIDE_MS = 6000;

export default function HeroCarousel() {
    const t = useTranslations('hero');
    const reduceMotion = useReducedMotion();
    const [currentSlide, setCurrentSlide] = useState(0);

    useEffect(() => {
        if (reduceMotion) return;
        const timer = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % IMAGES.length);
        }, SLIDE_MS);
        return () => clearInterval(timer);
    }, [reduceMotion]);

    const goTo = useCallback((index: number) => setCurrentSlide(index), []);

    return (
        <section className="relative min-h-[88svh] w-full overflow-hidden flex items-center">
            {/* Slides */}
            {IMAGES.map((img, index) => (
                <div
                    key={img}
                    className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out ${
                        index === currentSlide ? 'opacity-100' : 'opacity-0'
                    }`}
                    aria-hidden={index !== currentSlide}
                >
                    <Image
                        src={`/images/${img}`}
                        alt=""
                        fill
                        priority={index === 0}
                        sizes="100vw"
                        className="object-cover"
                        style={
                            !reduceMotion && index === currentSlide
                                ? { animation: `kenburns ${SLIDE_MS + 1400}ms ease-out forwards` }
                                : undefined
                        }
                    />
                </div>
            ))}
            {/* Scrim: darker at the base where the text sits */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/35" />

            {/* Content */}
            <div className="relative z-10 w-full max-w-7xl mx-auto px-4 md:px-6 pt-28 pb-20">
                <div className="max-w-3xl">
                    <motion.h1
                        initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                        className="font-display text-white text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[1.12] mb-6"
                    >
                        {t('welcome')}{' '}
                        <span className="block text-[clamp(2.5rem,6vw,4.75rem)]">{t('brand')}</span>
                    </motion.h1>
                    <motion.p
                        initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.9, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
                        className="text-white/85 text-base md:text-lg leading-relaxed max-w-xl mb-9"
                    >
                        {t('description')}
                    </motion.p>
                    <motion.div
                        initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.9, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="flex flex-wrap items-center gap-4"
                    >
                        <Button
                            asChild
                            size="lg"
                            className="rounded-full px-8 h-12 text-base bg-primary hover:bg-primary/90 transition-all duration-200 hover:shadow-lg hover:shadow-primary/25 active:scale-[0.98]"
                        >
                            <Link href="/join-us">{t('cta_join')}</Link>
                        </Button>
                        <Button
                            asChild
                            size="lg"
                            variant="outline"
                            className="rounded-full px-8 h-12 text-base bg-transparent border-white/40 text-white hover:bg-white/10 hover:text-white hover:border-white/70 transition-all duration-200 active:scale-[0.98]"
                        >
                            <Link href="/course">{t('cta_courses')}</Link>
                        </Button>
                    </motion.div>
                </div>
            </div>

            {/* Slide progress */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5">
                {IMAGES.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => goTo(index)}
                        aria-label={`Slide ${index + 1}`}
                        aria-current={index === currentSlide}
                        className={`h-1 rounded-full transition-all duration-500 ease-out ${
                            index === currentSlide
                                ? 'w-8 bg-white'
                                : 'w-3 bg-white/40 hover:bg-white/70'
                        }`}
                    />
                ))}
            </div>
        </section>
    );
}
