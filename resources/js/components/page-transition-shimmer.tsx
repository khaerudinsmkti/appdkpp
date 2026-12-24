import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

/**
 * Tracks Inertia GET route transitions with a smart delay (anti-flicker).
 * Ignores mutations (POST/PATCH/DELETE), prefetch, and same-path query-only updates.
 */
export function usePageTransitionLoading(delayMs = 140): boolean {
    const [isLoading, setIsLoading] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const clearTimer = () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };

        const removeStart = router.on('start', (event) => {
            const visit = event.detail.visit;
            if (visit.method.toLowerCase() !== 'get') return;
            if (visit.prefetch) return;

            // Only show full shimmer when navigating to a different menu/pathname
            const targetPath = visit.url.pathname;
            const currentPath = window.location.pathname;
            if (targetPath === currentPath) return;

            clearTimer();
            timerRef.current = setTimeout(() => {
                setIsLoading(true);
            }, delayMs);
        });

        const stop = () => {
            clearTimer();
            setIsLoading(false);
        };

        const removeFinish = router.on('finish', stop);
        const removeError = router.on('error', stop);

        return () => {
            clearTimer();
            removeStart();
            removeFinish();
            removeError();
        };
    }, [delayMs]);

    return isLoading;
}

export function PageTransitionShimmer({
    variant,
}: {
    variant: 'admin' | 'public';
}) {
    if (variant === 'admin') {
        return (
            <div
                className="space-y-5"
                role="status"
                aria-label="Memuat halaman..."
            >
                {/* GovTech Blue Gradient Banner Shimmer */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="shimmer-block-blue h-6 w-52 rounded-lg" />
                            <div className="shimmer-block-blue h-5 w-32 rounded-full" />
                        </div>
                        <div className="shimmer-block-blue h-8 w-36 rounded-xl" />
                    </div>
                </div>

                {/* 4 KPI Cards Shimmer */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-border dark:bg-card"
                        >
                            <div className="flex items-center justify-between">
                                <div className="shimmer-block h-3 w-24 rounded-md" />
                                <div className="shimmer-block size-8 rounded-lg" />
                            </div>
                            <div className="shimmer-block h-6 w-28 rounded-lg" />
                            <div className="shimmer-block h-3 w-32 rounded-md" />
                        </div>
                    ))}
                </div>

                {/* Main Table / Content Card Shimmer */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-border">
                        <div className="flex items-center gap-2.5">
                            <div className="shimmer-block h-9 w-56 rounded-xl" />
                            <div className="shimmer-block h-9 w-32 rounded-xl" />
                            <div className="shimmer-block h-9 w-28 rounded-xl" />
                        </div>
                        <div className="shimmer-block h-6 w-24 rounded-full" />
                    </div>
                    <div className="divide-y divide-slate-100 p-4 dark:divide-border">
                        {[0, 1, 2, 3, 4, 5].map((row) => (
                            <div
                                key={row}
                                className="flex items-center justify-between gap-4 py-3.5"
                            >
                                <div className="flex flex-1 items-center gap-3">
                                    <div className="shimmer-block size-9 shrink-0 rounded-xl" />
                                    <div className="flex-1 space-y-2">
                                        <div className="shimmer-block h-3.5 w-48 max-w-full rounded-md" />
                                        <div className="shimmer-block h-2.5 w-32 max-w-full rounded-md" />
                                    </div>
                                </div>
                                <div className="hidden items-center gap-3 sm:flex">
                                    <div className="shimmer-block h-5 w-20 rounded-full" />
                                    <div className="shimmer-block h-8 w-20 rounded-lg" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div role="status" aria-label="Memuat halaman...">
            {/* Public Hero Shimmer */}
            <div className="border-b border-slate-200 bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#2574C7] py-9">
                <div className="mx-auto max-w-[1280px] space-y-3 px-4 sm:px-6">
                    <div className="shimmer-block-blue h-5 w-56 rounded-full" />
                    <div className="shimmer-block-blue h-8 w-96 max-w-full rounded-xl" />
                    <div className="shimmer-block-blue h-4 w-[520px] max-w-full rounded-lg" />
                </div>
            </div>

            {/* Public Content Body Shimmer */}
            <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-6 sm:px-6">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <div
                            key={i}
                            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-border dark:bg-card"
                        >
                            <div className="flex items-center justify-between">
                                <div className="shimmer-block h-3 w-24 rounded-md" />
                                <div className="shimmer-block size-8 rounded-lg" />
                            </div>
                            <div className="shimmer-block h-6 w-28 rounded-lg" />
                            <div className="shimmer-block h-3 w-36 rounded-md" />
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8 dark:border-border dark:bg-card">
                        <div className="shimmer-block h-5 w-48 rounded-md" />
                        <div className="shimmer-block h-[360px] w-full rounded-xl" />
                    </div>
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4 dark:border-border dark:bg-card">
                        <div className="shimmer-block h-5 w-40 rounded-md" />
                        <div className="shimmer-block h-20 w-full rounded-xl" />
                        <div className="shimmer-block h-24 w-full rounded-xl" />
                        <div className="shimmer-block h-24 w-full rounded-xl" />
                    </div>
                </div>
            </div>
        </div>
    );
}
