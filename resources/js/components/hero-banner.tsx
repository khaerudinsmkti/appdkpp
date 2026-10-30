import {
    Activity,
    ArrowDown,
    CheckCircle2,
    Compass,
    Crosshair,
    Globe,
    Layers,
    LocateFixed,
    Navigation,
    ShieldCheck,
    Sparkles,
    Sprout,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

export interface HeroBannerProps {
    selectedYear: number;
    activeLp2bCount: number;
    activeLsdCount: number;
    totalLp2bPolygons: number;
    totalLsdPolygons: number;
    gpsLoading: boolean;
    onDetectGps: () => void;
    onTrySampleCoordinate?: (lat: number, lng: number) => void;
}

export default function HeroBanner({
    selectedYear,
    activeLp2bCount,
    activeLsdCount,
    totalLp2bPolygons,
    totalLsdPolygons,
    gpsLoading,
    onDetectGps,
    onTrySampleCoordinate,
}: HeroBannerProps) {
    const handleScrollTo = (elementId: string) => {
        const el = document.getElementById(elementId);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-card via-card/75 to-background py-10 sm:py-14 lg:py-16">
            {/* Ambient Background Glows */}
            <div className="pointer-events-none absolute -top-24 -left-24 size-80 rounded-full bg-[#34A853]/15 blur-3xl dark:bg-[#34A853]/10" />
            <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-[#4285F4]/15 blur-3xl dark:bg-[#4285F4]/10" />
            <div className="pointer-events-none absolute bottom-0 left-1/2 size-96 -translate-x-1/2 rounded-full bg-[#FBBC05]/10 blur-3xl" />

            {/* Subtle Spatial Coordinate Dot Grid Overlay */}
            <div
                className="pointer-events-none absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
                style={{
                    backgroundImage: 'radial-gradient(currentColor 1.2px, transparent 1.2px)',
                    backgroundSize: '24px 24px',
                }}
            />

            <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6">
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                    {/* Left Column (Headline, Value Prop, CTAs) */}
                    <div className="space-y-6 lg:col-span-7">
                        {/* Status Beacon & Identity Pill */}
                        <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-border bg-card/90 px-3.5 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur-sm">
                            <span className="relative flex size-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#34A853] opacity-75" />
                                <span className="relative inline-flex size-2 rounded-full bg-[#34A853]" />
                            </span>
                            <span className="font-semibold tracking-wide text-foreground">
                                DKPP KAB. INDRAMAYU
                            </span>
                            <span className="text-border">|</span>
                            <span className="text-muted-foreground">
                                Portal Geospasial Terpadu
                            </span>
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                                Peta {selectedYear}
                            </span>
                        </div>

                        {/* Hero Headline */}
                        <div className="space-y-3">
                            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.15]">
                                Sistem Informasi Geospasial Kawasan LP2B & LSD{' '}
                                <span className="bg-gradient-to-r from-[#1E7E34] via-[#34A853] to-[#4285F4] bg-clip-text text-transparent dark:from-[#81C995] dark:via-[#34A853] dark:to-[#8AB4F8]">
                                    Kabupaten Indramayu
                                </span>
                            </h1>

                            <p className="prose-measure text-sm text-muted-foreground sm:text-base leading-relaxed">
                                Layanan keterbukaan informasi geospasial resmi Dinas Ketahanan Pangan dan Pertanian untuk verifikasi mandiri titik lahan pertanian. Pastikan kepastian tata ruang{' '}
                                <strong className="text-foreground">Lahan Pertanian Pangan Berkelanjutan (LP2B)</strong>{' '}
                                dan{' '}
                                <strong className="text-foreground">Lahan Sawah yang Dilindungi (LSD)</strong>{' '}
                                di 31 kecamatan secara akurat, cepat, dan transparan.
                            </p>
                        </div>

                        {/* Main Call-to-Actions (CTAs) */}
                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            {/* Primary CTA: GPS Mobile Device Detection */}
                            <Button
                                type="button"
                                size="lg"
                                onClick={onDetectGps}
                                disabled={gpsLoading}
                                className="h-11 gap-2.5 rounded-[8px] bg-[#34A853] px-5 font-semibold text-white shadow-md hover:bg-[#2E9549] hover:shadow-lg transition-all"
                            >
                                {gpsLoading ? (
                                    <Spinner className="text-white" />
                                ) : (
                                    <LocateFixed className="size-4.5 animate-pulse" />
                                )}
                                <span>Cek Lokasi Saya (GPS HP)</span>
                            </Button>

                            {/* Secondary CTA: Smooth Scroll to Interactive Map */}
                            <Button
                                type="button"
                                variant="outline"
                                size="lg"
                                onClick={() => handleScrollTo('peta-interaktif')}
                                className="h-11 gap-2 rounded-[8px] border-border bg-card px-5 font-medium text-foreground hover:bg-secondary transition-all"
                            >
                                <Compass className="size-4 text-primary" />
                                <span>Buka Peta Interaktif</span>
                                <ArrowDown className="size-3.5 text-muted-foreground" />
                            </Button>

                            {/* Tertiary CTA: Smooth Scroll to Coordinate Checker Form */}
                            <Button
                                type="button"
                                variant="ghost"
                                size="lg"
                                onClick={() => handleScrollTo('cek-koordinat')}
                                className="h-11 gap-2 rounded-[8px] text-xs font-medium text-muted-foreground hover:text-foreground"
                            >
                                <Crosshair className="size-4 text-primary" />
                                <span>Input Koordinat Manual</span>
                            </Button>
                        </div>

                        {/* Trust Meta Items */}
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-[#34A853]" />
                                <span>31 Kecamatan Terpetakan</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-primary" />
                                <span>Proyeksi Spasial WGS84</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <CheckCircle2 className="size-3.5 text-[#FBBC05]" />
                                <span>Data Resmi DKPP Indramayu</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Column (Glassmorphic GIS HUD / Live Status Card) */}
                    <div className="lg:col-span-5">
                        <div className="shadow-material relative rounded-[12px] border border-border bg-card/90 p-5 backdrop-blur-md">
                            {/* Card Top Header */}
                            <div className="flex items-center justify-between border-b border-border pb-3.5">
                                <div className="flex items-center gap-2.5">
                                    <div className="flex size-9 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                        <Activity className="size-4.5 animate-pulse" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-semibold text-foreground">
                                            Pemantauan Spasial Aktif
                                        </h3>
                                        <p className="font-mono text-[11px] text-muted-foreground">
                                            WGS84 • EPSG:4326 • Indramayu
                                        </p>
                                    </div>
                                </div>
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-[#1E7E34] dark:text-[#81C995]">
                                    <span className="size-1.5 rounded-full bg-[#34A853]" />
                                    ONLINE
                                </span>
                            </div>

                            {/* Spatial Layer Highlights */}
                            <div className="mt-4 space-y-2.5">
                                {/* LP2B Live Pill */}
                                <div className="flex items-center justify-between rounded-[8px] border border-[#34A853]/30 bg-[#34A853]/[0.08] p-3 transition-colors hover:bg-[#34A853]/[0.12]">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-[#34A853]/20 text-[#1E7E34] dark:text-[#81C995]">
                                            <Sprout className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-semibold text-foreground">
                                                Zona LP2B (Pangan Berkelanjutan)
                                            </p>
                                            <p className="font-mono text-[11px] text-muted-foreground">
                                                {activeLp2bCount} Kecamatan • {totalLp2bPolygons.toLocaleString('id-ID')} Poligon
                                            </p>
                                        </div>
                                    </div>
                                    <Badge variant="success" className="text-[10px]">
                                        Terdata
                                    </Badge>
                                </div>

                                {/* LSD Live Pill */}
                                <div className="flex items-center justify-between rounded-[8px] border border-primary/30 bg-primary/[0.08] p-3 transition-colors hover:bg-primary/[0.12]">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-primary/20 text-primary">
                                            <ShieldCheck className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-semibold text-foreground">
                                                Kawasan LSD (Sawah Dilindungi)
                                            </p>
                                            <p className="font-mono text-[11px] text-muted-foreground">
                                                {activeLsdCount} Kecamatan • {totalLsdPolygons.toLocaleString('id-ID')} Poligon
                                            </p>
                                        </div>
                                    </div>
                                    <Badge variant="default" className="text-[10px]">
                                        Terlindungi
                                    </Badge>
                                </div>

                                {/* Base Administration Layers */}
                                <div className="flex items-center justify-between rounded-[8px] border border-border bg-secondary/60 p-3">
                                    <div className="flex items-center gap-2.5">
                                        <div className="flex size-8 shrink-0 items-center justify-center rounded-[6px] bg-foreground/10 text-foreground">
                                            <Globe className="size-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-semibold text-foreground">
                                                Batas Kecamatan & Desa
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                                31 Kecamatan Se-Kab. Indramayu
                                            </p>
                                        </div>
                                    </div>
                                    <Badge variant="outline" className="text-[10px]">
                                        Aktif
                                    </Badge>
                                </div>
                            </div>

                            {/* Quick Sample Trigger */}
                            {onTrySampleCoordinate && (
                                <div className="mt-4 border-t border-border pt-3">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            // Sample coordinate: Sindang / Indramayu (-6.3264, 108.3248)
                                            onTrySampleCoordinate(-6.3264, 108.3248);
                                            handleScrollTo('cek-koordinat');
                                        }}
                                        className="group flex w-full items-center justify-between rounded-[6px] border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition-all hover:border-primary/40 hover:bg-secondary hover:text-foreground"
                                    >
                                        <span className="flex items-center gap-1.5">
                                            <Sparkles className="size-3 text-primary group-hover:scale-110 transition-transform" />
                                            <span>Coba Contoh Titik Sawah (Sindang)</span>
                                        </span>
                                        <span className="font-mono text-[10px] text-primary">
                                            -6.3264, 108.3248 →
                                        </span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* 4 Feature Metric Cards Bar */}
                <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    {/* Stat 1 */}
                    <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card/80 p-3.5 shadow-xs backdrop-blur-xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                            <Globe className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="font-mono text-base font-bold text-foreground sm:text-lg">
                                31 Kec
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                Cakupan Indramayu
                            </p>
                        </div>
                    </div>

                    {/* Stat 2 */}
                    <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card/80 p-3.5 shadow-xs backdrop-blur-xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-[#34A853]/15 text-[#1E7E34] dark:text-[#81C995]">
                            <Sprout className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="font-mono text-base font-bold text-[#1E7E34] dark:text-[#81C995] sm:text-lg">
                                LP2B
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                Lahan Berkelanjutan
                            </p>
                        </div>
                    </div>

                    {/* Stat 3 */}
                    <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card/80 p-3.5 shadow-xs backdrop-blur-xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                            <ShieldCheck className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="font-mono text-base font-bold text-primary sm:text-lg">
                                LSD
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                Sawah Dilindungi
                            </p>
                        </div>
                    </div>

                    {/* Stat 4 */}
                    <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card/80 p-3.5 shadow-xs backdrop-blur-xs">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-[#FBBC05]/15 text-[#B06000] dark:text-[#FDD663]">
                            <LocateFixed className="size-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="font-mono text-base font-bold text-foreground sm:text-lg">
                                Instan
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                                Cek GPS & Koordinat
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

