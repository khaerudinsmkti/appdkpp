import { Link, usePage } from '@inertiajs/react';
import {
    Home,
    LogIn,
    MapPin,
    MapPinned,
    Menu,
    Stethoscope,
    Wheat,
    X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { BackToTop } from '@/components/back-to-top';
import {
    PageTransitionShimmer,
    usePageTransitionLoading,
} from '@/components/page-transition-shimmer';
import { PwaInstallButton } from '@/components/pwa-install-button';
import { VisitorSurveyPopup } from '@/components/visitor-survey-popup';
import { cn } from '@/lib/utils';
import { dashboard, home, login } from '@/routes';

type PublicNavKey = 'home' | 'peta' | 'tanam' | 'keswan';

interface PublicLayoutProps {
    activeNav: PublicNavKey;
    children: ReactNode;
}

const navItems: Array<{
    key: PublicNavKey;
    label: string;
    href: string;
    icon: typeof Home;
}> = [
    {
        key: 'home',
        label: 'Beranda',
        href: '/',
        icon: Home,
    },
    {
        key: 'peta',
        label: 'Peta LP2B & LSD',
        href: '/peta-lp2b',
        icon: MapPinned,
    },
    {
        key: 'tanam',
        label: 'Peta Tanam & Panen',
        href: '/peta-tanam',
        icon: Wheat,
    },
    {
        key: 'keswan',
        label: 'Cek Keswan',
        href: '/cek-keswan',
        icon: Stethoscope,
    },
];

export default function PublicLayout({
    activeNav,
    children,
}: PublicLayoutProps) {
    const { props, url } = usePage();
    const { auth, branding } = props;
    const isTransitioning = usePageTransitionLoading(140);
    const siteName = branding?.site_name || 'SI Ketan AYU';
    const siteTagline =
        branding?.site_tagline || 'Sistem Informasi Ketahanan Pangan Indramayu';
    const logoUrl = branding?.logo_url || '/images/logo-emblem.png?v=2';
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    return (
        <div className="flex min-h-[100dvh] flex-col bg-canvas text-[#1E293B] dark:bg-background dark:text-foreground">
            {/* Consistent GovTech Navy Header */}
            <header className="sticky top-0 z-[1100] border-b border-white/10 bg-shell text-white shadow-md">
                <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
                    {/* Consistent Brand Logo & Name */}
                    <Link
                        href={home()}
                        className="flex min-w-0 items-center gap-3"
                    >
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                            <img
                                src={logoUrl}
                                alt={`Logo ${siteName}`}
                                className="size-full object-cover"
                            />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="truncate text-[15px] font-bold tracking-tight text-white">
                                    {siteName}
                                </span>
                                <span className="hidden rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-bold text-slate-900 sm:inline-flex">
                                    LAYANAN PUBLIK
                                </span>
                            </div>
                            <p className="hidden truncate text-[11px] text-blue-100/80 sm:block">
                                {siteTagline}
                            </p>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav
                        aria-label="Navigasi Publik"
                        className="hidden items-center gap-1.5 md:flex"
                    >
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeNav === item.key;

                            return (
                                <Link
                                    key={item.key}
                                    href={item.href}
                                    className={cn(
                                        'inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition',
                                        isActive
                                            ? 'bg-[#2574C7] text-white shadow-sm'
                                            : 'text-blue-100 hover:bg-white/10 hover:text-white',
                                    )}
                                >
                                    <Icon
                                        className="size-3.5"
                                        strokeWidth={1.75}
                                    />
                                    <span>{item.label}</span>
                                </Link>
                            );
                        })}

                        <span className="mx-1.5 h-5 w-px bg-white/15" />

                        <PwaInstallButton />

                        {auth.user ? (
                            <Link
                                href={dashboard()}
                                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/15"
                            >
                                Dashboard Admin
                            </Link>
                        ) : (
                            <Link
                                href={login()}
                                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/15"
                            >
                                <LogIn className="size-3.5" />
                                Masuk Admin
                            </Link>
                        )}
                    </nav>

                    {/* Mobile Hamburger Trigger */}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/15 md:hidden"
                        aria-label="Buka menu navigasi"
                    >
                        {mobileMenuOpen ? (
                            <X className="size-4.5" />
                        ) : (
                            <Menu className="size-4.5" />
                        )}
                    </button>
                </div>

                {/* Mobile Dropdown Nav */}
                {mobileMenuOpen && (
                    <div className="border-t border-white/10 bg-[#082F54] px-4 py-3 md:hidden">
                        <div className="flex flex-col gap-1.5">
                            {navItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = activeNav === item.key;

                                return (
                                    <Link
                                        key={item.key}
                                        href={item.href}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                            'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition',
                                            isActive
                                                ? 'bg-[#2574C7] text-white'
                                                : 'text-blue-100 hover:bg-white/10',
                                        )}
                                    >
                                        <Icon className="size-4" />
                                        <span>{item.label}</span>
                                    </Link>
                                );
                            })}
                            <div className="mt-1 space-y-2 border-t border-white/10 pt-2">
                                <PwaInstallButton className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-3 py-2 text-xs font-bold text-slate-900" />
                                {auth.user ? (
                                    <Link
                                        href={dashboard()}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white"
                                    >
                                        Dashboard Admin
                                    </Link>
                                ) : (
                                    <Link
                                        href={login()}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white"
                                    >
                                        <LogIn className="size-3.5" />
                                        Masuk Admin
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </header>

            {/* Page Content */}
            <div className="flex-1">
                {isTransitioning ? (
                    <PageTransitionShimmer variant="public" />
                ) : (
                    <div
                        key={url.split('?')[0]}
                        className="animate-page-enter"
                    >
                        {children}
                    </div>
                )}
            </div>

            {/* Consistent Institutional GovTech Footer */}
            <footer className="mt-10 border-t border-white/10 bg-shell text-white">
                <div className="h-1 w-full bg-gradient-to-r from-[#0A4785] via-[#2574C7] to-[#F59E0B]" />
                <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
                    <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                        {/* Left Column: Brand & Multi-Service Portal Description */}
                        <div className="space-y-4 md:col-span-7">
                            <div className="flex items-center gap-3">
                                <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1E3EAD] shadow-sm ring-1 ring-white/25">
                                    <img
                                        src={logoUrl}
                                        alt={`Logo ${siteName}`}
                                        className="size-full object-cover"
                                    />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[15px] font-bold tracking-tight text-white">
                                            {siteName}
                                        </span>
                                        <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-bold text-slate-900">
                                            PORTAL LAYANAN
                                        </span>
                                    </div>
                                    <p className="text-xs text-blue-200/80">
                                        {siteTagline}
                                    </p>
                                </div>
                            </div>

                            <p className="max-w-lg text-xs leading-relaxed text-blue-100/80 sm:text-sm">
                                Portal resmi layanan publik digital Dinas
                                Ketahanan Pangan dan Pertanian Kabupaten
                                Indramayu yang menyediakan layanan geospasial
                                LP2B &amp; LSD, skrining kesehatan hewan (Cek
                                Keswan), serta berbagai layanan bidang pangan
                                dan pertanian lainnya yang terus dikembangkan.
                            </p>

                            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100">
                                <span className="size-1.5 rounded-full bg-emerald-400" />
                                <span>
                                    Layanan Terintegrasi • 31 Kecamatan Kab.
                                    Indramayu
                                </span>
                            </div>
                        </div>

                        {/* Right Column: Agency Info Glass Card */}
                        <div className="md:col-span-5">
                            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold tracking-wider text-sky-200 uppercase">
                                        Instansi Pengelola
                                    </span>
                                    <span className="flex size-7 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/15 text-[10px] font-bold text-emerald-200">
                                        IMY
                                    </span>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-white">
                                        Dinas Ketahanan Pangan dan Pertanian
                                    </p>
                                    <p className="text-xs text-blue-100/80">
                                        Pemerintah Kabupaten Indramayu, Provinsi
                                        Jawa Barat
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 border-t border-white/10 pt-2.5 text-[11px] text-blue-200/80">
                                    <MapPin className="size-3.5 shrink-0 text-amber-300" />
                                    <span>
                                        Pelayanan Publik Digital Bidang Pangan,
                                        Pertanian &amp; Peternakan
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Copyright Bar */}
                    <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-blue-200/75 sm:flex-row">
                        <p>
                            &copy; {new Date().getFullYear()} Dinas Ketahanan
                            Pangan dan Pertanian Kabupaten Indramayu. Hak cipta
                            dilindungi.
                        </p>
                        <p className="text-blue-200/70">
                            Portal Layanan Digital DKPP Indramayu
                        </p>
                    </div>
                </div>
            </footer>

            <BackToTop />
            <VisitorSurveyPopup />
        </div>
    );
}
