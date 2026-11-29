import Image from "next/image";

type PageHeaderProps = {
    title: string;
    lede?: string;
    /** Optional background image behind the deep-green wash. */
    image?: string;
};

/**
 * Shared header band for inner brand pages: deep green, display type,
 * sized to clear the fixed navbar.
 */
export default function PageHeader({ title, lede, image }: PageHeaderProps) {
    return (
        <section className="relative overflow-hidden bg-tertiary dark:bg-[hsl(104,60%,10%)] text-white">
            {image && (
                <>
                    <Image
                        src={image}
                        alt=""
                        fill
                        sizes="100vw"
                        priority
                        className="object-cover"
                        aria-hidden
                    />
                    <div className="absolute inset-0 bg-[hsl(104,80%,10%)]/80" />
                </>
            )}
            <div className="relative max-w-7xl mx-auto px-4 md:px-6 pt-36 md:pt-44 pb-14 md:pb-20">
                <h1 className="font-display text-[clamp(2rem,4.5vw,3.25rem)] leading-tight mb-4">
                    {title}
                </h1>
                {lede && (
                    <p className="text-white/80 text-base md:text-lg leading-relaxed max-w-2xl">
                        {lede}
                    </p>
                )}
            </div>
        </section>
    );
}
