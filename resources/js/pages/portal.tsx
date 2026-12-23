import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    CheckCircle2,
    Clock,
    Compass,
    HeartPulse,
    LayoutGrid,
    type LucideIcon,
    MapPinned,
    ShieldAlert,
    ShoppingBasket,
    Sprout,
    Stethoscope,
    Wheat,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import PublicLayout from '@/layouts/public-layout';

interface PortalProps {
    stats: {
        activeServices: number;
        kecamatanCount: number;
        activeMapsCount: number;
        activeDiseasesCount: number;
        publishedArticlesCount: number;
        plantedVillagesCount?: number;
    };
}

type ServiceCatalogItem = {
    id: string;
    title: string;
    division: string;
    description: string;
    href?: string;
    status: 'active' | 'coming_soon';
    icon: LucideIcon;
    cardClass: string;
    iconBoxClass: string;
    accentTextClass: string;
    meta?: string;
};

export default function Portal({ stats }: PortalProps) {
    const services: ServiceCatalogItem[] = [
        {
            id: 'peta-lp2b',
            title: 'Peta & Cek Koordinat LP2B & LSD',
            division: 'Bidang Tanaman Pangan',
            description:
                'Verifikasi mandiri titik koordinat lahan pertanian (GPS HP & input manual) terhadap peta resmi Lahan Pertanian Pangan Berkelanjutan (LP2B) dan Lahan Sawah yang Dilindungi (LSD).',
            href: '/peta-lp2b',
            status: 'active',
            icon: MapPinned,
            cardClass:
                'border-cyan-200/80 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] hover:border-cyan-300 dark:border-cyan-500/25 dark:from-cyan-950/45 dark:to-slate-900/60',
            iconBoxClass:
                'border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300',
            accentTextClass: 'text-[#0E8A9E] dark:text-cyan-300',
            meta: `${stats.activeMapsCount} Layer Aktif • 31 Kecamatan`,
        },
        {
            id: 'peta-tanam',
            title: 'Peta Sebaran Tanam, Kekeringan & Puso',
            division: 'Bidang Tanaman Pangan • Level Desa',
            description:
                'Pemantauan luas tanam, kekeringan, dan puso per desa dengan perkiraan waktu panen otomatis dan gradasi warna wilayah yang berubah saat mendekati panen.',
            href: '/peta-tanam',
            status: 'active',
            icon: Wheat,
            cardClass:
                'border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-[#F2FBF7] to-white hover:border-emerald-300 dark:border-emerald-500/25 dark:from-emerald-950/40 dark:to-slate-900/60',
            iconBoxClass:
                'border-emerald-400/25 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
            accentTextClass: 'text-emerald-700 dark:text-emerald-300',
            meta: `${stats.plantedVillagesCount ?? 0} Desa Terpantau • Simulasi Panen`,
        },
        {
            id: 'cek-keswan',
            title: 'Cek Keswan (Skrining Kesehatan Hewan)',
            division: 'Bidang Peternakan & Kesehatan Hewan',
            description:
                'Skrining awal gejala penyakit hewan ternak & peliharaan lengkap dengan saran penanganan, referensi obat, upload foto kotoran (Hybrid AI + Visual Picker), serta artikel edukasi.',
            href: '/cek-keswan',
            status: 'active',
            icon: Stethoscope,
            cardClass:
                'border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] hover:border-amber-300 dark:border-amber-500/25 dark:from-amber-950/40 dark:to-slate-900/60',
            iconBoxClass:
                'border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300',
            accentTextClass: 'text-[#A16207] dark:text-amber-300',
            meta: `${stats.activeDiseasesCount} Penyakit • ${stats.publishedArticlesCount} Artikel Edukasi`,
        },
        {
            id: 'harga-pangan',
            title: 'Informasi Harga & Stok Pangan',
            division: 'Bidang Ketahanan Pangan',
            description:
                'Pemantauan perkembangan harga komoditas pangan strategis dan ketersediaan stok pangan di pasar-pasar utama Kabupaten Indramayu.',
            status: 'coming_soon',
            icon: ShoppingBasket,
            cardClass:
                'border-slate-200 bg-white dark:border-border dark:bg-card',
            iconBoxClass:
                'border-blue-200/70 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15',
            accentTextClass: 'text-slate-500',
        },
        {
            id: 'penyuluhan-pertanian',
            title: 'Layanan Penyuluhan & Rekomendasi Tanam',
            division: 'Bidang Penyuluhan Pertanian',
            description:
                'Panduan kalender tanam, rekomendasi pemupukan berimbang, serta konsultasi kelompok tani dengan penyuluh pertanian lapangan (PPL).',
            status: 'coming_soon',
            icon: Sprout,
            cardClass:
                'border-slate-200 bg-white dark:border-border dark:bg-card',
            iconBoxClass:
                'border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
            accentTextClass: 'text-slate-500',
        },
        {
            id: 'pelaporan-opt',
            title: 'Pelaporan Hama & Pengendalian OPT',
            division: 'Bidang Perlindungan Tanaman',
            description:
                'Pelaporan cepat serangan Organisme Pengganggu Tumbuhan (OPT) pada lahan sawah untuk percepatan penanganan lapangan.',
            status: 'coming_soon',
            icon: ShieldAlert,
            cardClass:
                'border-slate-200 bg-white dark:border-border dark:bg-card',
            iconBoxClass:
                'border-rose-200/70 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
            accentTextClass: 'text-slate-500',
        },
        {
            id: 'puskeswan-keliling',
            title: 'Jadwal Vaksinasi & Puskeswan Keliling',
            division: 'UPTD Puskeswan Indramayu',
            description:
                'Informasi jadwal layanan vaksinasi ternak gratis, pengobatan hewan, dan pelayanan kesehatan hewan keliling per kecamatan.',
            status: 'coming_soon',
            icon: HeartPulse,
            cardClass:
                'border-slate-200 bg-white dark:border-border dark:bg-card',
            iconBoxClass:
                'border-indigo-200/70 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300',
            accentTextClass: 'text-slate-500',
        },
    ];

    return (
        <>
            <Head title="Portal Layanan Digital — DKPP Kabupaten Indramayu" />

            <PublicLayout activeNav="home">
                {/* ==================== HERO BANNER ==================== */}
                <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-[#0A4785] via-[#1360B0] to-[#2574C7] py-12 text-white sm:py-14 lg:py-16">
                    <div
                        className="pointer-events-none absolute inset-0 opacity-[0.08]"
                        style={{
                            backgroundImage:
                                'radial-gradient(white 1.2px, transparent 1.2px)',
                            backgroundSize: '24px 24px',
                        }}
                    />

                    <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6">
                        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
                            {/* Left Hero Copy */}
                            <div className="space-y-5 lg:col-span-7">
                                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-medium text-blue-50 backdrop-blur-sm">
                                    <span className="relative flex size-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-75" />
                                        <span className="relative inline-flex size-2 rounded-full bg-[#F59E0B]" />
                                    </span>
                                    <span className="font-bold tracking-wide text-white">
                                        PEMERINTAH KABUPATEN INDRAMAYU
                                    </span>
                                    <span className="text-white/40">|</span>
                                    <span className="text-blue-100">
                                        Portal Layanan Digital DKPP
                                    </span>
                                </div>

                                <div className="space-y-3">
                                    <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl lg:leading-[1.18]">
                                        Portal Layanan Terpadu{' '}
                                        <span className="text-sky-200">
                                            Dinas Ketahanan Pangan &amp;
                                            Pertanian
                                        </span>{' '}
                                        Kabupaten Indramayu
                                    </h1>
                                    <p className="prose-measure text-sm leading-relaxed text-blue-100/90 sm:text-base">
                                        Satu pintu layanan publik digital resmi
                                        DKPP Kabupaten Indramayu untuk membantu
                                        masyarakat, petani, dan peternak
                                        mengakses verifikasi lahan pertanian
                                        (LP2B &amp; LSD), skrining kesehatan
                                        hewan (Cek Keswan), serta beragam
                                        layanan sektor pangan dan pertanian
                                        lainnya secara cepat, transparan, dan
                                        mudah.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Button
                                        size="lg"
                                        asChild
                                        className="h-11 gap-2 rounded-xl bg-[#F59E0B] px-5 font-bold text-slate-900 shadow-md hover:bg-amber-400"
                                    >
                                        <a href="#katalog-layanan">
                                            <LayoutGrid className="size-4" />
                                            <span>Jelajahi Katalog Layanan</span>
                                        </a>
                                    </Button>
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        asChild
                                        className="h-11 gap-2 rounded-xl border-white/25 bg-white/15 px-5 font-semibold text-white hover:border-white/40 hover:bg-white/25 hover:text-white"
                                    >
                                        <Link href="/peta-lp2b">
                                            <Compass className="size-4 text-sky-200" />
                                            <span>Buka Peta LP2B &amp; LSD</span>
                                        </Link>
                                    </Button>
                                </div>
                            </div>

                            {/* Right Floating White Summary Card */}
                            <div className="lg:col-span-5">
                                <div className="rounded-2xl border border-white/20 bg-white p-5 text-[#1E293B] shadow-2xl dark:border-border dark:bg-card dark:text-foreground">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-3.5 dark:border-border">
                                        <div>
                                            <h2 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                                Ringkasan Layanan Publik
                                            </h2>
                                            <p className="text-[11px] text-slate-500">
                                                DKPP Kabupaten Indramayu
                                            </p>
                                        </div>
                                        <Badge variant="success" className="text-[10px]">
                                            ONLINE 24/7
                                        </Badge>
                                    </div>

                                    <div className="mt-4 grid grid-cols-2 gap-3">
                                        <div className="rounded-xl border border-blue-200/70 bg-[#EAF4FF]/70 p-3 dark:border-primary/25 dark:bg-primary/15">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Layanan Aktif
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.activeServices} Modul
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-cyan-200/70 bg-[#E2F7FC]/65 p-3 dark:border-cyan-500/25 dark:bg-cyan-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Cakupan Wilayah
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.kecamatanCount} Kec
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-200/80 bg-[#FEF6D8]/70 p-3 dark:border-amber-500/25 dark:bg-amber-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Layer Spasial
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.activeMapsCount} File
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/30">
                                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                                Basis Data Keswan
                                            </p>
                                            <p className="mt-1 text-xl font-extrabold text-[#0F172A] dark:text-white">
                                                {stats.activeDiseasesCount} Penyakit
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== KATALOG LAYANAN ==================== */}
                <main
                    id="katalog-layanan"
                    className="mx-auto max-w-[1280px] scroll-mt-20 space-y-6 px-4 py-8 sm:px-6"
                >
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                            <div>
                                <div className="flex items-center gap-2.5">
                                    <span className="size-2 rounded-full bg-primary" />
                                    <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                                        Katalog Layanan DKPP Kabupaten Indramayu
                                    </h2>
                                </div>
                                <p className="mt-1 pl-4.5 text-xs text-slate-500 dark:text-muted-foreground">
                                    Pilih layanan digital yang tersedia.
                                    Layanan baru akan terus ditambahkan secara
                                    bertahap sesuai kebutuhan masyarakat.
                                </p>
                            </div>
                            <Badge variant="default" className="w-fit">
                                {stats.activeServices} Aktif ·{' '}
                                {services.length - stats.activeServices} Segera
                                Hadir
                            </Badge>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 lg:grid-cols-3">
                            {services.map((service) => {
                                const Icon = service.icon;
                                const isActive = service.status === 'active';

                                const cardBody = (
                                    <div
                                        className={`flex h-full flex-col justify-between rounded-2xl border p-5 transition-all ${service.cardClass} ${
                                            isActive
                                                ? 'shadow-xs hover:-translate-y-0.5 hover:shadow-md'
                                                : 'opacity-85'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-3">
                                                <div
                                                    className={`flex size-12 shrink-0 items-center justify-center rounded-2xl border ${service.iconBoxClass}`}
                                                >
                                                    <Icon
                                                        className="size-6"
                                                        strokeWidth={1.75}
                                                    />
                                                </div>

                                                {isActive ? (
                                                    <Badge
                                                        variant="success"
                                                        className="gap-1 text-[10px]"
                                                    >
                                                        <CheckCircle2 className="size-3" />
                                                        Tersedia
                                                    </Badge>
                                                ) : (
                                                    <Badge
                                                        variant="secondary"
                                                        className="gap-1 text-[10px]"
                                                    >
                                                        <Clock className="size-3" />
                                                        Segera Hadir
                                                    </Badge>
                                                )}
                                            </div>

                                            <p className="mt-4 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-muted-foreground">
                                                {service.division}
                                            </p>
                                            <h3 className="mt-1 text-base leading-snug font-extrabold text-[#0F172A] dark:text-foreground">
                                                {service.title}
                                            </h3>
                                            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-muted-foreground">
                                                {service.description}
                                            </p>
                                        </div>

                                        <div className="mt-5 flex items-center justify-between border-t border-slate-200/70 pt-3.5 dark:border-border">
                                            {isActive ? (
                                                <>
                                                    <span
                                                        className={`text-xs font-bold ${service.accentTextClass}`}
                                                    >
                                                        Buka Layanan
                                                    </span>
                                                    <ArrowRight
                                                        className={`size-4 ${service.accentTextClass}`}
                                                    />
                                                </>
                                            ) : (
                                                <span className="text-xs font-medium text-slate-400">
                                                    Dalam tahap pengembangan
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );

                                if (isActive && service.href) {
                                    return (
                                        <Link
                                            key={service.id}
                                            href={service.href}
                                            className="block h-full"
                                        >
                                            {cardBody}
                                        </Link>
                                    );
                                }

                                return (
                                    <div key={service.id} className="h-full">
                                        {cardBody}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </main>
            </PublicLayout>
        </>
    );
}
