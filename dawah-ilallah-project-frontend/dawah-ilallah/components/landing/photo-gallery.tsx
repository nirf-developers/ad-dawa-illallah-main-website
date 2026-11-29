'use client';

import Image from "next/image";
import { useTranslations } from 'next-intl';
import { Reveal, Stagger, StaggerItem } from "./motion";

export default function PhotoGallery() {
    const t = useTranslations('gallery');

    const photos = [
        { src: '/images/img-1.jpg', span: 'row-span-2' },
        { src: '/images/img-2.jpg', span: 'row-span-1' },
        { src: '/images/img-3.jpg', span: 'row-span-1' },
        { src: '/images/img-4.jpg', span: 'row-span-2' },
        { src: '/images/img-5.jpg', span: 'row-span-1' },
        { src: '/images/img-1.jpg', span: 'row-span-1' }
    ];

    return (
        <section className="bg-muted/60 py-16 md:py-24">
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <Reveal className="mb-10 md:mb-14">
                    <h2 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary">
                        {t('title')}
                    </h2>
                </Reveal>

                <Stagger className="grid grid-cols-2 md:grid-cols-3 auto-rows-[150px] md:auto-rows-[200px] gap-3 md:gap-4">
                    {photos.map((photo, index) => (
                        <StaggerItem key={index} className={photo.span}>
                            <div className="group relative w-full h-full overflow-hidden rounded-2xl">
                                <Image
                                    src={photo.src}
                                    alt={`${t('title')} — ${index + 1}`}
                                    fill
                                    sizes="(min-width: 768px) 33vw, 50vw"
                                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                                />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors duration-300" />
                            </div>
                        </StaggerItem>
                    ))}
                </Stagger>
            </div>
        </section>
    );
}
