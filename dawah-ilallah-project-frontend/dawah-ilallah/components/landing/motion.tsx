'use client';

import * as React from 'react';
import {
    motion,
    useReducedMotion,
    useInView,
    useMotionValue,
    animate,
} from 'framer-motion';
import { useLocale } from 'next-intl';

const EASE_OUT_QUINT = [0.22, 1, 0.36, 1] as const;

type RevealProps = {
    children: React.ReactNode;
    /** Seconds to hold back the entrance, for gentle staggers. */
    delay?: number;
    /** Extra classes on the wrapping div. */
    className?: string;
    /** Rise distance in px. Defaults to 18. */
    distance?: number;
};

/**
 * Courteous scroll reveal: a short rise + fade, once, honoring reduced motion.
 */
export function Reveal({ children, delay = 0, className, distance = 18 }: RevealProps) {
    const reduceMotion = useReducedMotion();

    return (
        <motion.div
            className={className}
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: distance }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ duration: 0.65, delay, ease: EASE_OUT_QUINT }}
        >
            {children}
        </motion.div>
    );
}

type StaggerProps = {
    children: React.ReactNode;
    className?: string;
    /** Seconds between each child entrance. */
    gap?: number;
};

const staggerItem = {
    hidden: { opacity: 0, y: 16 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.6, ease: EASE_OUT_QUINT },
    },
};

/**
 * Staggered reveal for a list/grid. Wrap each child in <StaggerItem>.
 */
export function Stagger({ children, className, gap = 0.08 }: StaggerProps) {
    const reduceMotion = useReducedMotion();

    if (reduceMotion) {
        return <div className={className}>{children}</div>;
    }

    return (
        <motion.div
            className={className}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '0px 0px -10% 0px' }}
            transition={{ staggerChildren: gap }}
        >
            {children}
        </motion.div>
    );
}

export function StaggerItem({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    const reduceMotion = useReducedMotion();

    if (reduceMotion) {
        return <div className={className}>{children}</div>;
    }

    return (
        <motion.div className={className} variants={staggerItem}>
            {children}
        </motion.div>
    );
}

type CountUpProps = {
    value: number;
    /** Rendered after the number, e.g. "+". */
    suffix?: string;
    className?: string;
    duration?: number;
};

/**
 * Counts up to `value` when scrolled into view, formatted for the active
 * locale (Bengali digits under `bn`). Reduced motion shows the value at once.
 */
export function CountUp({ value, suffix = '', className, duration = 1.6 }: CountUpProps) {
    const locale = useLocale();
    const reduceMotion = useReducedMotion();
    const ref = React.useRef<HTMLSpanElement>(null);
    const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
    const motionValue = useMotionValue(0);
    const [display, setDisplay] = React.useState(0);

    const formatter = React.useMemo(
        () => new Intl.NumberFormat(locale === 'bn' ? 'bn' : 'en'),
        [locale]
    );

    React.useEffect(() => {
        if (!inView) return;
        if (reduceMotion) {
            setDisplay(value);
            return;
        }
        const controls = animate(motionValue, value, {
            duration,
            ease: [0.22, 1, 0.36, 1],
            onUpdate: (latest) => setDisplay(Math.round(latest)),
        });
        return () => controls.stop();
    }, [inView, value, duration, reduceMotion, motionValue]);

    return (
        <span ref={ref} className={className}>
            {formatter.format(display)}
            {suffix}
        </span>
    );
}
