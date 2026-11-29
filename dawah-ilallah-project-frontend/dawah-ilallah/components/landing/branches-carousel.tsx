'use client';

import * as React from "react";
import { MapPin } from 'lucide-react';
import Image from "next/image";
import Autoplay from "embla-carousel-autoplay";
import { useTranslations } from 'next-intl';

import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from "@/components/ui/carousel";
import { Reveal } from "./motion";
import { API_BASE_URL } from "@/lib/config";

export default function BranchesCarousel() {
    const t = useTranslations('branches');

    const [branches, setBranches] = React.useState<any[]>([]);

    React.useEffect(() => {
        const fetchBranches = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/branches/`);
                if (res.ok) {
                    const data = await res.json();
                    const list = Array.isArray(data) ? data : (data.results || []);
                    if (list.length > 0) {
                        setBranches(list.map((b: any) => ({
                            title: b.name,
                            location: b.address || "",
                            image: b.cover_pic || '/images/img-1.jpg'
                        })));
                        return;
                    }
                } else {
                    console.error(`[branches] Failed to fetch from ${API_BASE_URL}: HTTP ${res.status}`);
                }
            } catch (error) {
                console.error(`[branches] Failed to reach backend at ${API_BASE_URL} (check NEXT_PUBLIC_API_URL):`, error);
            }

            // Fallback
            setBranches([
                {
                    title: t('dhaka'),
                    location: t('dhaka_loc'),
                    image: '/images/img-1.jpg'
                },
                {
                    title: t('chittagong'),
                    location: t('chittagong_loc'),
                    image: '/images/img-2.jpg'
                },
                {
                    title: t('sylhet'),
                    location: t('sylhet_loc'),
                    image: '/images/img-3.jpg'
                },
                {
                    title: t('rajshahi'),
                    location: t('rajshahi_loc'),
                    image: '/images/img-4.jpg'
                },
                {
                    title: t('khulna'),
                    location: t('khulna_loc'),
                    image: '/images/img-1.jpg'
                }
            ]);
        };

        fetchBranches();
    }, [t]);

    const plugin = React.useRef(
        Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true })
    );

    return (
        <section className="max-w-7xl mx-auto px-4 md:px-6 py-16 md:py-24">
            <Reveal className="mb-10 md:mb-14">
                <h2 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary">
                    {t('title')}
                </h2>
            </Reveal>

            <Reveal delay={0.1}>
                <Carousel
                    plugins={[plugin.current]}
                    opts={{
                        align: "start",
                        loop: true,
                    }}
                    className="w-full"
                >
                    <CarouselContent className="-ml-5">
                        {branches.map((branch, index) => (
                            <CarouselItem key={index} className="pl-5 md:basis-1/2">
                                <div className="group relative rounded-2xl overflow-hidden h-64 md:h-80">
                                    <Image
                                        src={branch.image}
                                        alt={branch.title}
                                        fill
                                        sizes="(min-width: 768px) 50vw, 100vw"
                                        className="object-cover group-hover:scale-[1.04] transition-transform duration-700 ease-out"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                                    <div className="absolute inset-x-0 bottom-0 p-6 md:p-7 text-white">
                                        <h3 className="font-display text-xl md:text-2xl mb-1.5">
                                            {branch.title}
                                        </h3>
                                        <p className="flex items-center text-sm text-white/80">
                                            <MapPin className="w-4 h-4 mr-2 shrink-0" aria-hidden />
                                            {branch.location}
                                        </p>
                                    </div>
                                </div>
                            </CarouselItem>
                        ))}
                    </CarouselContent>

                    <div className="flex justify-end gap-2 mt-6 md:absolute md:-top-[4.5rem] md:right-0 md:mt-0">
                        <CarouselPrevious className="static translate-y-0 rounded-full transition-colors duration-200 hover:bg-primary hover:border-primary hover:text-primary-foreground" />
                        <CarouselNext className="static translate-y-0 rounded-full transition-colors duration-200 hover:bg-primary hover:border-primary hover:text-primary-foreground" />
                    </div>
                </Carousel>
            </Reveal>
        </section>
    );
}
