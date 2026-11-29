'use client';

import * as React from "react";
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

export default function ActivitiesCarousel() {
    const t = useTranslations('activities');

    const [activities, setActivities] = React.useState<any[]>([]);

    React.useEffect(() => {
        const fetchActivities = async () => {
            try {
                const res = await fetch(`${API_BASE_URL}/activities/`);
                if (res.ok) {
                    const data = await res.json();
                    const list = Array.isArray(data) ? data : (data.results || []);
                    if (list.length > 0) {
                        setActivities(list.map((a: any) => ({
                            title: a.title,
                            description: a.content || "",
                            image: a.cover_pic || '/images/img-1.jpg'
                        })));
                        return;
                    }
                } else {
                    console.error(`[activities] Failed to fetch from ${API_BASE_URL}: HTTP ${res.status}`);
                }
            } catch (error) {
                console.error(`[activities] Failed to reach backend at ${API_BASE_URL} (check NEXT_PUBLIC_API_URL):`, error);
            }

            // No fallback data
        };

        fetchActivities();
    }, [t]);

    const plugin = React.useRef(
        Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true })
    );

    if (activities.length === 0) return null;

    return (
        <section className="bg-muted/60 py-16 md:py-24">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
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
                            {activities.map((activity, index) => (
                                <CarouselItem key={index} className="pl-5 md:basis-1/2 lg:basis-1/3">
                                    <article className="group bg-card border border-border rounded-2xl overflow-hidden h-full flex flex-col transition-all duration-300 hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_hsl(104_100%_19%/0.35)]">
                                        <div className="relative h-48 md:h-56 overflow-hidden">
                                            <Image
                                                src={activity.image}
                                                alt={activity.title}
                                                width={500}
                                                height={300}
                                                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-700 ease-out"
                                            />
                                        </div>
                                        <div className="p-6 flex flex-col flex-1">
                                            <h3 className="font-display text-xl md:text-2xl text-foreground mb-2">
                                                {activity.title}
                                            </h3>
                                            <p className="text-muted-foreground text-sm md:text-base leading-relaxed flex-1 line-clamp-4">
                                                {activity.description}
                                            </p>
                                        </div>
                                    </article>
                                </CarouselItem>
                            ))}
                        </CarouselContent>

                        <div className="flex justify-end gap-2 mt-6 md:absolute md:-top-[4.5rem] md:right-0 md:mt-0">
                            <CarouselPrevious className="static translate-y-0 rounded-full transition-colors duration-200 hover:bg-primary hover:border-primary hover:text-primary-foreground" />
                            <CarouselNext className="static translate-y-0 rounded-full transition-colors duration-200 hover:bg-primary hover:border-primary hover:text-primary-foreground" />
                        </div>
                    </Carousel>
                </Reveal>
            </div>
        </section>
    );
}
