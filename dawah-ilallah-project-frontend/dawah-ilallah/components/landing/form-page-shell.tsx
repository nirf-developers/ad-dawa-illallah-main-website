'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Reveal } from './motion';

type FormPageShellProps = {
    title: string;
    description: string;
    /** Route of the listing page this form belongs to. */
    backHref: string;
    children: React.ReactNode;
};

/**
 * Shared shell for registration/consultancy form pages: clears the fixed
 * navbar, centers the form, and keeps the header calm and formal.
 */
export default function FormPageShell({ title, description, backHref, children }: FormPageShellProps) {
    const t = useTranslations('form_shell');

    return (
        <div className="min-h-screen pt-28 md:pt-36 pb-16 md:pb-24">
            <div className="max-w-3xl mx-auto px-4 md:px-6">
                <Reveal>
                    <Link
                        href={backHref as any}
                        className="group inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors duration-200 mb-8"
                    >
                        <ArrowLeft
                            className="w-4 h-4 transition-transform duration-300 group-hover:-translate-x-0.5"
                            aria-hidden
                        />
                        {t('back')}
                    </Link>
                    <h1 className="font-display text-3xl md:text-4xl text-tertiary dark:text-primary mb-4">
                        {title}
                    </h1>
                    <p className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-[65ch] mb-10">
                        {description}
                    </p>
                </Reveal>
                <Reveal delay={0.1}>
                    <div className="bg-card border border-border rounded-2xl p-6 md:p-10 shadow-[0_16px_40px_-32px_hsl(104_100%_19%/0.4)]">
                        {children}
                    </div>
                </Reveal>
            </div>
        </div>
    );
}
