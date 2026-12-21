import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageBannerProps = {
    title: string;
    badge?: string;
    actions?: ReactNode;
    className?: string;
};

export function PageBanner({
    title,
    badge,
    actions,
    className,
}: PageBannerProps) {
    return (
        <div
            className={cn(
                'relative flex flex-wrap items-center justify-between gap-4 overflow-hidden bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white',
                className,
            )}
        >
            <div className="relative z-10 flex flex-wrap items-center gap-3">
                <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                    {title}
                </h1>
                {badge && (
                    <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-blue-50">
                        {badge}
                    </span>
                )}
            </div>

            <div className="relative z-10 flex items-center gap-4">
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}

                {/* Decorative 3x3 Translucent Square Grid */}
                <div
                    className="hidden grid-cols-3 gap-1.5 opacity-45 sm:grid"
                    aria-hidden="true"
                >
                    <span className="size-3.5 rounded-sm border border-white/50 bg-white/40" />
                    <span className="size-3.5 rounded-sm border border-white/50 bg-white/40" />
                    <span className="size-3.5 rounded-sm border border-white/50 bg-white/40" />
                    <span className="size-3.5 rounded-sm border border-white/40 bg-white/25" />
                    <span className="size-3.5 rounded-sm border border-white/40 bg-white/25" />
                    <span className="size-3.5 rounded-sm border border-white/40 bg-white/25" />
                    <span className="size-3.5 rounded-sm border border-white/30 bg-white/15" />
                    <span className="size-3.5 rounded-sm border border-white/30 bg-white/15" />
                    <span className="size-3.5 rounded-sm border border-white/30 bg-white/15" />
                </div>
            </div>
        </div>
    );
}
