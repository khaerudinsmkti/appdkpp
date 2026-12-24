import { usePage } from '@inertiajs/react';

export default function AppLogo({
    inverted = false,
}: {
    inverted?: boolean;
}) {
    const { branding } = usePage().props;
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const siteTagline =
        branding?.site_tagline || 'Sistem Informasi Ketahanan Pangan Indramayu';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';

    return (
        <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/20">
                <img
                    src={logoUrl}
                    alt={`Logo ${siteName}`}
                    className="size-full object-cover"
                />
            </div>
            <div className="min-w-0">
                <span
                    className={
                        inverted
                            ? 'block truncate text-[15px] leading-tight font-bold tracking-tight text-white'
                            : 'block truncate text-[15px] leading-tight font-bold tracking-tight text-[#1E293B] dark:text-foreground'
                    }
                >
                    {siteName}
                </span>
                <span
                    className={
                        inverted
                            ? 'block truncate text-[10px] leading-tight text-blue-100/80'
                            : 'block truncate text-[10px] leading-tight text-slate-500 dark:text-muted-foreground'
                    }
                >
                    {siteTagline}
                </span>
            </div>
        </div>
    );
}
