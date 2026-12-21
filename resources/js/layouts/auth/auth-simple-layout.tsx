import { Link, usePage } from '@inertiajs/react';
import { Layers } from 'lucide-react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { name } = usePage().props;

    return (
        <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-shell p-4 sm:p-6 md:p-10">
            <div className="animate-material-in relative z-10 w-full max-w-md">
                <div className="overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-card">
                    {/* Blue Gradient Banner Strip */}
                    <div className="relative flex items-center justify-between overflow-hidden bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white">
                        <Link
                            href={home()}
                            className="relative z-10 flex items-center gap-3"
                        >
                            <div className="flex size-8 items-center justify-center rounded-lg bg-white/15 shadow-sm">
                                <Layers className="size-4 text-white" strokeWidth={1.75} />
                            </div>
                            <span className="text-sm font-bold tracking-tight">
                                {name || 'DKPP Indramayu'}
                            </span>
                        </Link>

                        <div
                            className="relative z-10 grid grid-cols-3 gap-1 opacity-45"
                            aria-hidden="true"
                        >
                            <span className="size-2.5 rounded-xs border border-white/50 bg-white/40" />
                            <span className="size-2.5 rounded-xs border border-white/50 bg-white/40" />
                            <span className="size-2.5 rounded-xs border border-white/50 bg-white/40" />
                            <span className="size-2.5 rounded-xs border border-white/40 bg-white/25" />
                            <span className="size-2.5 rounded-xs border border-white/40 bg-white/25" />
                            <span className="size-2.5 rounded-xs border border-white/40 bg-white/25" />
                        </div>
                    </div>

                    <div className="flex flex-col gap-6 p-7 sm:p-8">
                        <div className="space-y-1.5">
                            <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-foreground">
                                {title}
                            </h1>
                            {description && (
                                <p className="text-sm leading-relaxed text-slate-500 dark:text-muted-foreground">
                                    {description}
                                </p>
                            )}
                        </div>

                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
