import { Link, usePage } from '@inertiajs/react';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { branding } = usePage().props;
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const siteTagline =
        branding?.site_tagline || 'Sistem Informasi Ketahanan Pangan Indramayu';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';

    return (
        <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-shell p-4 sm:p-6 md:p-10">
            <div className="animate-material-in relative z-10 w-full max-w-md">
                <div className="overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-card">
                    {/* Blue Gradient Banner Strip */}
                    <div className="relative flex items-center justify-between overflow-hidden bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white">
                        <Link
                            href={home()}
                            className="relative z-10 flex min-w-0 items-center gap-3"
                        >
                            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                                <img
                                    src={logoUrl}
                                    alt={`Logo ${siteName}`}
                                    className="size-full object-cover"
                                />
                            </div>
                            <div className="min-w-0">
                                <span className="block truncate text-sm leading-tight font-bold tracking-tight">
                                    {siteName}
                                </span>
                                <span className="block truncate text-[10px] leading-tight text-blue-100/85">
                                    {siteTagline}
                                </span>
                            </div>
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
