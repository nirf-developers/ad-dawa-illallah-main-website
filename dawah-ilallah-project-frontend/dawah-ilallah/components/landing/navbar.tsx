'use client';

import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import Image from "next/image";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Button } from "../ui/button";
import { ModeToggle } from "@/components/mode-toggle-button";
import { useTranslations, useLocale } from 'next-intl';

export default function Navbar() {
    const t = useTranslations('navbar');
    const locale = useLocale();
    const router = useRouter();
    const pathname = usePathname();
    const reduceMotion = useReducedMotion();
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const navLinks = [
        { name: t('home'), href: '/' },
        { name: t('about'), href: '/about-us' },
        { name: t('news'), href: '/news-page' },
        { name: t('join'), href: '/join-us' },
        { name: t('consultancy'), href: '/consultancy' },
    ];

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 24);
        };
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const toggleLanguage = () => {
        const nextLocale = locale === 'en' ? 'bn' : 'en';
        router.replace(pathname, { locale: nextLocale });
    };

    const isActive = (href: string) =>
        href === '/' ? pathname === '/' : pathname.startsWith(href);

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300 ${
                scrolled || mobileMenuOpen
                    ? 'bg-background/85 backdrop-blur-xl border-border shadow-[0_1px_0_0_hsl(0_0%_0%/0.02),0_8px_24px_-16px_hsl(0_0%_0%/0.25)]'
                    : 'bg-background/60 backdrop-blur-md border-transparent'
            }`}
        >
            <div className="max-w-7xl mx-auto px-4 md:px-6">
                <div className="flex h-16 md:h-20 items-center justify-between gap-4">
                    {/* Logo */}
                    <Link href="/" className="flex items-center gap-3 shrink-0 group">
                        <Image
                            src="/images/logo.png"
                            alt="Ad Dawah Ilallah logo"
                            width={65}
                            height={65}
                            className="h-10 w-10 md:h-12 md:w-12 object-contain transition-transform duration-300 group-hover:scale-[1.04]"
                            priority
                        />
                        <span className="hidden sm:block font-display text-lg md:text-xl leading-tight text-tertiary dark:text-primary-foreground tracking-wide">
                            {locale === 'bn' ? 'আদ দাওয়াহ ইলাল্লাহ' : 'Ad Dawah Ilallah'}
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav className="hidden lg:flex items-center gap-1">
                        {navLinks.map((link) => {
                            const active = isActive(link.href);
                            return (
                                <Link
                                    key={link.name}
                                    href={link.href as any}
                                    className={`relative px-3.5 py-2 text-sm rounded-md transition-colors duration-200 ${
                                        active
                                            ? 'text-tertiary dark:text-primary font-semibold'
                                            : 'text-foreground/75 hover:text-foreground'
                                    }`}
                                >
                                    {link.name}
                                    {active && (
                                        <motion.span
                                            layoutId="nav-active"
                                            className="absolute inset-x-3.5 -bottom-px h-0.5 rounded-full bg-primary"
                                            transition={
                                                reduceMotion
                                                    ? { duration: 0 }
                                                    : { type: 'spring', stiffness: 380, damping: 34 }
                                            }
                                        />
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Desktop Right Side */}
                    <div className="hidden lg:flex items-center gap-3">
                        <Button
                            asChild
                            className="rounded-full px-5 bg-tertiary text-white hover:bg-tertiary/90 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90 transition-all duration-200 hover:shadow-md active:scale-[0.98]"
                        >
                            <Link href="/login">{t('emaktab')}</Link>
                        </Button>

                        <ModeToggle />

                        <Button
                            onClick={toggleLanguage}
                            variant="outline"
                            className="rounded-full w-12 transition-colors duration-200"
                            aria-label={locale === 'en' ? 'বাংলায় দেখুন' : 'Switch to English'}
                        >
                            {locale === 'en' ? 'বাং' : 'EN'}
                        </Button>
                    </div>

                    {/* Mobile Right Side */}
                    <div className="flex lg:hidden items-center gap-2">
                        <ModeToggle />
                        <Button
                            onClick={toggleLanguage}
                            variant="outline"
                            className="rounded-full"
                            aria-label={locale === 'en' ? 'বাংলায় দেখুন' : 'Switch to English'}
                        >
                            {locale === 'en' ? 'বাং' : 'EN'}
                        </Button>
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="p-2 rounded-full border border-border transition-colors duration-200 hover:bg-muted"
                            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                            aria-expanded={mobileMenuOpen}
                        >
                            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {/* Mobile Menu */}
                <AnimatePresence>
                    {mobileMenuOpen && (
                        <motion.div
                            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            className="lg:hidden overflow-hidden"
                        >
                            <div className="py-4 border-t border-border space-y-1">
                                {navLinks.map((link, i) => (
                                    <motion.div
                                        key={link.name}
                                        initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.04 * i, duration: 0.25, ease: 'easeOut' }}
                                    >
                                        <Link
                                            href={link.href as any}
                                            className={`block px-3 py-2.5 rounded-lg text-base transition-colors duration-200 ${
                                                isActive(link.href)
                                                    ? 'bg-primary/10 text-tertiary dark:text-primary font-semibold'
                                                    : 'text-foreground/80 hover:bg-muted'
                                            }`}
                                            onClick={() => setMobileMenuOpen(false)}
                                        >
                                            {link.name}
                                        </Link>
                                    </motion.div>
                                ))}
                                <div className="pt-3 px-3">
                                    <Button
                                        asChild
                                        className="w-full rounded-full bg-tertiary text-white hover:bg-tertiary/90 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
                                    >
                                        <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                                            {t('emaktab')}
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </header>
    );
}
