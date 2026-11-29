import Image from "next/image";
import { useTranslations } from 'next-intl';
import { Link } from "@/i18n/navigation";
import { Mail, Phone, MapPin } from 'lucide-react';

export function Footer() {
    const t = useTranslations('footer');
    const currentYear = new Date().getFullYear();

    const quickLinks = [
        { label: t('links.about'), href: '/about-us' },
        { label: t('links.news'), href: '/news-page' },
        { label: t('links.courses'), href: '/course' },
        { label: t('links.join'), href: '/join-us' },
        { label: t('links.consultancy'), href: '/consultancy' },
    ];

    const programs = [
        { label: t('act.quran'), href: '/join-us/quran-deen-course' },
        { label: t('act.khutba'), href: '/join-us/khutba' },
        { label: t('act.magazine'), href: '/join-us/al-itisam' },
        { label: t('act.events'), href: '/join-us/program' },
    ];

    return (
        <footer className="bg-tertiary dark:bg-[hsl(104,60%,10%)] text-white">
            {/* Epigraph */}
            <div className="max-w-3xl mx-auto px-4 md:px-6 pt-16 md:pt-20 pb-12 md:pb-16 text-center">
                <p className="font-display text-xl md:text-2xl leading-relaxed text-white/95">
                    “{t('verse')}”
                </p>
                <p className="mt-4 text-sm text-white/60">{t('verse_ref')}</p>
            </div>

            <div className="border-t border-white/10">
                <div className="max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] gap-10 lg:gap-12">
                        {/* Brand */}
                        <div>
                            <Link href="/" className="inline-flex items-center gap-3 mb-5">
                                <Image
                                    src="/images/adllwhite.png"
                                    alt="Ad Dawah Ilallah logo"
                                    width={56}
                                    height={56}
                                    className="h-12 w-12 object-contain"
                                />
                                <span className="font-display text-xl text-white">
                                    Ad Dawah Ilallah
                                </span>
                            </Link>
                            <p className="text-white/70 text-sm leading-relaxed max-w-xs">
                                {t('desc')}
                            </p>
                        </div>

                        {/* Quick Links */}
                        <nav aria-label={t('quick_links')}>
                            <h3 className="font-display text-lg mb-4 text-white/95">{t('quick_links')}</h3>
                            <ul className="space-y-2.5 text-sm">
                                {quickLinks.map((link) => (
                                    <li key={link.label}>
                                        <Link
                                            href={link.href as any}
                                            className="inline-block text-white/70 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-200"
                                        >
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        {/* Programs */}
                        <nav aria-label={t('activities')}>
                            <h3 className="font-display text-lg mb-4 text-white/95">{t('activities')}</h3>
                            <ul className="space-y-2.5 text-sm">
                                {programs.map((link) => (
                                    <li key={link.label}>
                                        <Link
                                            href={link.href as any}
                                            className="inline-block text-white/70 hover:text-white hover:translate-x-0.5 transition-[color,transform] duration-200"
                                        >
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>

                        {/* Contact */}
                        <div>
                            <h3 className="font-display text-lg mb-4 text-white/95">{t('contact')}</h3>
                            <ul className="space-y-3 text-sm text-white/70">
                                <li className="flex items-start gap-3">
                                    <Mail className="w-4 h-4 mt-0.5 shrink-0 text-white/50" aria-hidden />
                                    <a
                                        href="mailto:info@dawahilallah.org"
                                        className="hover:text-white transition-colors duration-200"
                                    >
                                        info@dawahilallah.org
                                    </a>
                                </li>
                                <li className="flex items-start gap-3">
                                    <Phone className="w-4 h-4 mt-0.5 shrink-0 text-white/50" aria-hidden />
                                    <a
                                        href="tel:+8801234567890"
                                        className="hover:text-white transition-colors duration-200"
                                        dir="ltr"
                                    >
                                        +880 1234 567890
                                    </a>
                                </li>
                                <li className="flex items-start gap-3">
                                    <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-white/50" aria-hidden />
                                    <span>{t('address_val')}</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom bar */}
            <div className="border-t border-white/10">
                <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs md:text-sm text-white/55">
                    <p>&#169; {currentYear} Ad Dawah Ilallah. {t('rights')}</p>
                    <Link
                        href="/login"
                        className="hover:text-white transition-colors duration-200"
                    >
                        {t('emaktab')}
                    </Link>
                </div>
            </div>
        </footer>
    );
}
