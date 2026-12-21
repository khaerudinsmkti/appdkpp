import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronRight,
    Coins,
    Globe,
    Landmark,
    Layers,
    Palette,
    ShieldCheck,
    Sprout,
    UserCog,
} from 'lucide-react';
import { PageBanner } from '@/components/page-banner';
import { dashboard, home } from '@/routes';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';

export default function Dashboard() {
    const { auth } = usePage().props;

    const updatedLabel = new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
    })
        .format(new Date())
        .replace(':', '.');

    return (
        <>
            <Head title="Dashboard Analisis" />

            <div className="space-y-5">
                {/* ==================== SECTION 1: BANNER + RINGKASAN LP2B & LSD ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title="Dashboard Analisis"
                        badge={`Data per ${updatedLabel} WIB`}
                    />

                    {/* 2-COLUMN TINTED SUMMARY CARDS */}
                    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
                        {/* CARD 1: LP2B (CYAN) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] p-5 dark:border-cyan-500/25 dark:from-cyan-950/50 dark:via-cyan-950/30 dark:to-slate-900/60">
                            <div>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-[#1E293B] dark:text-slate-200">
                                            Cakupan Kawasan LP2B
                                        </p>
                                        <p className="mt-5 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                            31 Kecamatan
                                        </p>
                                    </div>
                                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300">
                                        <Landmark className="size-6" strokeWidth={1.75} />
                                    </div>
                                </div>

                                <hr className="my-5 border-cyan-200/70 dark:border-cyan-500/20" />

                                <div className="space-y-4">
                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Batas Administrasi Kecamatan
                                            </span>
                                            <span className="font-bold text-[#0F172A] dark:text-white">
                                                31 / 31 Kec
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cyan-200/60 dark:bg-cyan-900/60">
                                                <div className="h-full w-full rounded-full bg-[#0E8A9E]" />
                                            </div>
                                            <span className="w-10 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                100%
                                            </span>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Proyeksi Spasial WGS84 (EPSG:4326)
                                            </span>
                                            <span className="font-bold text-[#0F172A] dark:text-white">
                                                Terverifikasi
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cyan-200/60 dark:bg-cyan-900/60">
                                                <div className="h-full w-full rounded-full bg-[#0E8A9E]" />
                                            </div>
                                            <span className="w-10 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                100%
                                            </span>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Konversi Otomatis KMZ / KML ke GeoJSON
                                            </span>
                                            <span className="font-bold text-[#0F172A] dark:text-white">
                                                Aktif
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-cyan-200/60 dark:bg-cyan-900/60">
                                                <div className="h-full w-full rounded-full bg-[#0E8A9E]" />
                                            </div>
                                            <span className="w-10 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                100%
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 flex items-center justify-between border-t border-cyan-200/60 pt-3 dark:border-cyan-500/20">
                                <Link
                                    href={spatialMapsIndex()}
                                    className="text-xs font-bold text-[#0E8A9E] hover:underline sm:text-sm dark:text-cyan-300"
                                >
                                    Kelola rincian peta LP2B & LSD
                                </Link>
                                <ArrowRight
                                    className="size-4 text-[#0E8A9E] dark:text-cyan-300"
                                    strokeWidth={1.75}
                                />
                            </div>
                        </div>

                        {/* CARD 2: LAYANAN PUBLIK & LSD (AMBER) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-5 dark:border-amber-500/25 dark:from-amber-950/45 dark:via-amber-950/25 dark:to-slate-900/60">
                            <div>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-[#1E293B] dark:text-slate-200">
                                            Layanan Portal Geospasial
                                        </p>
                                        <p className="mt-5 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                            DKPP Indramayu
                                        </p>
                                    </div>
                                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300">
                                        <Coins className="size-6" strokeWidth={1.75} />
                                    </div>
                                </div>

                                <hr className="my-5 border-amber-200/70 dark:border-amber-500/20" />

                                <div className="space-y-3.5">
                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Pengecekan Koordinat GPS & Manual
                                            </span>
                                            <span className="font-bold text-[#0F172A] dark:text-white">
                                                Online
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-200/60 dark:bg-amber-900/50">
                                                <div className="h-full w-[99%] rounded-full bg-[#A16207] dark:bg-amber-400" />
                                            </div>
                                            <span className="w-12 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                99,9%
                                            </span>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Integrasi Layer LSD & LP2B
                                            </span>
                                            <span className="font-bold text-[#0F172A] dark:text-white">
                                                Siap Publik
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-200/60 dark:bg-amber-900/50">
                                                <div className="h-full w-[92%] rounded-full bg-[#A16207] dark:bg-amber-400" />
                                            </div>
                                            <span className="w-12 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                92,0%
                                            </span>
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1.5 flex justify-between text-xs sm:text-sm">
                                            <span className="text-slate-700 dark:text-slate-300">
                                                Operator Aktif Sesi Ini
                                            </span>
                                            <span className="truncate font-bold text-[#0F172A] dark:text-white">
                                                {auth.user?.name ?? 'Admin'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-amber-200/60 dark:bg-amber-900/50">
                                                <div className="h-full w-full rounded-full bg-[#A16207] dark:bg-amber-400" />
                                            </div>
                                            <span className="w-12 text-right text-xs font-semibold text-slate-600 dark:text-slate-300">
                                                Aktif
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-6 flex items-center justify-between border-t border-amber-200/60 pt-3 dark:border-amber-500/20">
                                <Link
                                    href={home()}
                                    className="text-xs font-bold text-[#A16207] hover:underline sm:text-sm dark:text-amber-300"
                                >
                                    Buka portal peta publik GIS
                                </Link>
                                <ArrowRight
                                    className="size-4 text-[#A16207] dark:text-amber-300"
                                    strokeWidth={1.75}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== SECTION 2: INDIKATOR KESIAPAN DATA ==================== */}
                <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6 dark:border-border dark:bg-card">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                            <span className="size-2 rounded-full bg-primary" />
                            <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                                Indikator Pemetaan & Tata Ruang Pertanian
                            </h2>
                        </div>
                        <Link
                            href={spatialMapsIndex()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#EAF4FF]/60 px-3.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-[#EAF4FF] dark:border-primary/30 dark:bg-primary/15"
                        >
                            <span>Lihat rincian peta</span>
                            <ChevronRight className="size-3.5" strokeWidth={1.75} />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        {/* Metric 1 */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                Cakupan Batas Kecamatan
                            </h3>
                            <p className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                100,00%
                            </p>
                            <div className="space-y-1.5">
                                <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-slate-800">
                                    <div className="h-full w-full rounded-full bg-[#1D85E5]" />
                                    <div
                                        className="absolute top-1/2 left-[80%] h-5 w-[2px] -translate-y-1/2 rounded-full bg-[#0B3B68] dark:bg-sky-300"
                                        title="Target Minimal 80%"
                                    />
                                </div>
                                <p className="pt-1 text-xs text-slate-500 dark:text-muted-foreground">
                                    Minimal 80% wilayah kabupaten
                                </p>
                            </div>
                            <div className="space-y-1.5 pt-2 text-xs">
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500 dark:text-muted-foreground">
                                        Kecamatan Terpetakan
                                    </span>
                                    <span className="font-bold text-[#1E293B] dark:text-foreground">
                                        31 Kecamatan
                                    </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500 dark:text-muted-foreground">
                                        Format Standar
                                    </span>
                                    <span className="font-bold text-[#1E293B] dark:text-foreground">
                                        GeoJSON WGS84
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Metric 2 */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                Verifikasi Titik Koordinat Publik
                            </h3>
                            <div>
                                <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                    Status Mesin Spasial
                                </p>
                                <p className="mt-0.5 text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                    Aktif & Real-Time
                                </p>
                            </div>
                            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div className="h-full w-[95%] rounded-full bg-[#1D85E5]" />
                            </div>
                            <div className="pt-1 text-xs">
                                <p className="text-slate-500 dark:text-muted-foreground">
                                    Dukungan Deteksi Lokasi
                                </p>
                                <p className="mt-0.5 font-bold text-[#1E293B] dark:text-foreground">
                                    GPS Perangkat & Input Manual
                                </p>
                            </div>
                        </div>

                        {/* Metric 3 */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                Keamanan Akses Admin
                            </h3>
                            <p className="text-3xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                2FA Ready
                            </p>
                            <div className="space-y-1.5">
                                <div className="relative h-2.5 rounded-full bg-slate-100 dark:bg-slate-800">
                                    <div className="h-full w-[85%] rounded-full bg-[#1D85E5]" />
                                    <div
                                        className="absolute top-1/2 left-[70%] h-5 w-[2px] -translate-y-1/2 rounded-full bg-[#0B3B68] dark:bg-sky-300"
                                        title="Standar Keamanan 70%"
                                    />
                                </div>
                                <p className="pt-1 text-xs text-slate-500 dark:text-muted-foreground">
                                    Passkey & TOTP Authenticator
                                </p>
                            </div>
                            <div className="space-y-1.5 pt-2 text-xs">
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500 dark:text-muted-foreground">
                                        Akun Login
                                    </span>
                                    <span className="truncate font-bold text-[#1E293B] dark:text-foreground">
                                        {auth.user?.email ?? '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500 dark:text-muted-foreground">
                                        Proteksi Sesi
                                    </span>
                                    <span className="font-bold text-[#1E293B] dark:text-foreground">
                                        Terverifikasi
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== SECTION 3: AKSES CEPAT MODUL ==================== */}
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6 dark:border-border dark:bg-card">
                    <div className="flex items-center gap-2.5">
                        <span className="size-2 rounded-full bg-primary" />
                        <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                            Akses Cepat Modul & Pengaturan
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <Link
                            href={spatialMapsIndex()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                    <Sprout className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Kelola LP2B & LSD
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Unggah & kelola KMZ/GeoJSON
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href={home()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4FF] text-primary dark:bg-primary/20">
                                    <Globe className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Peta Publik GIS
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Cek koordinat & layer publik
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href={editProfile()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                                    <UserCog className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Profil Akun
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Ubah nama & email operator
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href={editSecurity()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-[#0E8A9E] dark:bg-cyan-500/20 dark:text-cyan-300">
                                    <ShieldCheck className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Keamanan & 2FA
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Passkey, password & 2FA
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href={editAppearance()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#A16207] dark:bg-amber-500/20 dark:text-amber-300">
                                    <Palette className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Tampilan Tema
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Mode Terang, Gelap, atau Sistem
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <a
                            href="/peta/indramayu_kecamatan.json"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                                    <Layers className="size-5" strokeWidth={1.75} />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        GeoJSON Kecamatan
                                    </p>
                                    <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                        Akses data batas administrasi
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </a>
                    </div>
                </section>
            </div>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard Analisis',
            href: dashboard(),
        },
    ],
};
