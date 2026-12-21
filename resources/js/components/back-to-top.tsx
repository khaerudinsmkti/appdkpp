import { ArrowUp } from 'lucide-react';
import { type RefObject, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

type BackToTopProps = {
    scrollContainerRef?: RefObject<HTMLElement | null>;
    threshold?: number;
    className?: string;
};

export function BackToTop({
    scrollContainerRef,
    threshold = 280,
    className,
}: BackToTopProps) {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const container = scrollContainerRef?.current;

        const handleScroll = () => {
            const scrollTop = container
                ? container.scrollTop
                : window.scrollY || document.documentElement.scrollTop;
            setVisible(scrollTop > threshold);
        };

        handleScroll();

        if (container) {
            container.addEventListener('scroll', handleScroll, {
                passive: true,
            });
            return () => container.removeEventListener('scroll', handleScroll);
        }

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [scrollContainerRef, threshold]);

    const scrollToTop = () => {
        const container = scrollContainerRef?.current;
        if (container) {
            container.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    return (
        <button
            type="button"
            onClick={scrollToTop}
            aria-label="Kembali ke atas"
            title="Kembali ke atas"
            className={cn(
                'fixed right-5 bottom-5 z-[250] flex size-11 cursor-pointer items-center justify-center rounded-full bg-primary text-white shadow-lg ring-2 ring-white/80 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0052A3] hover:shadow-xl active:translate-y-0 sm:right-6 sm:bottom-6 dark:ring-slate-900/80',
                visible
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none translate-y-3 opacity-0',
                className,
            )}
        >
            <ArrowUp className="size-5" strokeWidth={2} />
        </button>
    );
}
