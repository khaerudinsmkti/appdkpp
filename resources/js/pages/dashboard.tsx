import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    ChevronRight,
    Download,
    Globe,
    KeyRound,
    Landmark,
    Monitor,
    ShieldCheck,
    Smartphone,
    Sprout,
    Stethoscope,
    UserCog,
    Users,
} from 'lucide-react';
import { PageBanner } from '@/components/page-banner';
import { dashboard, home } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';

interface VisitorCategoryStat {
    key: string;
    label: string;
    count: number;
    percent: number;
}

interface DailyTrendStat {
    date: string;
    label: string;
    count: number;
}

interface EntryPageStat {
    path: string;
    label: string;
    count: number;
    percent: number;
}

interface DashboardProps {
    selectedDays: number;
    visitorStats: {
        total: number;
        today: number;
        period: number;
        mobile: number;
        desktop: number;
        categories: VisitorCategoryStat[];
        dailyTrend: DailyTrendStat[];
        pages: EntryPageStat[];
    };
    portalStats: {
        activeMaps: number;
        activeDiseases: number;
        keswanChecks: number;
    };
}

const DAY_FILTERS = [
    { days: 7, label: '7 Hari' },
    { days: 30, label: '30 Hari' },
    { days: 90, label: '90 Hari' },
    { days: 365, label: '1 Tahun' },
];

export default function Dashboard({
    selectedDays = 30,
    visitorStats,
    portalStats,
}: DashboardProps) {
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

    const maxDailyCount = Math.max(
        1,
        ...visitorStats.dailyTrend.map((d) => d.count),
    );
    const mobilePercent =
        visitorStats.period > 0
            ? Math.round((visitorStats.mobile / visitorStats.period) * 100)
            : 0;
    const desktopPercent =
        visitorStats.period > 0 ? Math.max(0, 100 - mobilePercent) : 0;

    return (
        <>
            <Head title="Dashboard Analisis" />

            <div className="space-y-5">
                {/* ==================== SECTION 1: BANNER + RINGKASAN PENGUNJUNG & LAYANAN ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title="Dashboard Analisis"
                        badge={`Data per ${updatedLabel} WIB`}
                    />

                    {/* 2-COLUMN TINTED SUMMARY CARDS */}
                    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-2">
                        {/* CARD 1: TOTAL PENGUNJUNG LAYANAN (CYAN) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] p-5 dark:border-cyan-500/25 dark:from-cyan-950/50 dark:via-cyan-950/30 dark:to-slate-900/60">
                            <div>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-[#1E293B] dark:text-slate-200">
                                            Total Pengunjung Portal Publik
                                        </p>
                                        <p className="mt-4 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                            {visitorStats.total.toLocaleString(
                                                'id-ID',
                                            )}{' '}
                                            <span className="text-sm font-semibold text-slate-500">
                                                Kunjungan
                                            </span>
                                        </p>
                                    </div>
                                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300">
                                        <Users
                                            className="size-6"
                                            strokeWidth={1.75}
                                        />
                                    </div>
                                </div>

                                <hr className="my-4 border-cyan-200/70 dark:border-cyan-500/20" />

                                <div className="space-y-3">
                                    <div className="flex items-center justify-between text-xs sm:text-sm">
                                        <span className="text-slate-700 dark:text-slate-300">
                                            Kunjungan Hari Ini
                                        </span>
                                        <span className="font-bold text-[#0F172A] dark:text-white">
                                            {visitorStats.today.toLocaleString(
                                                'id-ID',
                                            )}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-xs sm:text-sm">
                                        <span className="text-slate-700 dark:text-slate-300">
                                            Periode {selectedDays} Hari Terakhir
                                        </span>
                                        <span className="font-bold text-[#0F172A] dark:text-white">
                                            {visitorStats.period.toLocaleString(
                                                'id-ID',
                                            )}
                                        </span>
                                    </div>

                                    <div className="space-y-1.5 pt-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                                <Smartphone className="size-3.5 text-[#0E8A9E]" />
                                                Mobile ({mobilePercent}%)
                                            </span>
                                            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                                <Monitor className="size-3.5 text-[#0E8A9E]" />
                                                Desktop ({desktopPercent}%)
                                            </span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-cyan-200/60 dark:bg-cyan-900/60">
                                            <div
                                                className="h-full rounded-full bg-[#0E8A9E]"
                                                style={{
                                                    width: `${mobilePercent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 flex items-center justify-between border-t border-cyan-200/60 pt-3 dark:border-cyan-500/20">
                                <a
                                    href={`/dashboard/visitors/export?days=${selectedDays}`}
                                    className="text-xs font-bold text-[#0E8A9E] hover:underline sm:text-sm dark:text-cyan-300"
                                >
                                    Unduh Rekap Pengunjung (CSV)
                                </a>
                                <Download
                                    className="size-4 text-[#0E8A9E] dark:text-cyan-300"
                                    strokeWidth={1.75}
                                />
                            </div>
                        </div>

                        {/* CARD 2: RINGKASAN MODUL LAYANAN DKPP (AMBER) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-5 dark:border-amber-500/25 dark:from-amber-950/45 dark:via-amber-950/25 dark:to-slate-900/60">
                            <div>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-sm font-semibold text-[#1E293B] dark:text-slate-200">
                                            Status Layanan Digital DKPP
                                        </p>
                                        <p className="mt-4 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                            2 Modul Aktif
                                        </p>
                                    </div>
                                    <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300">
                                        <Landmark
                                            className="size-6"
                                            strokeWidth={1.75}
                                        />
                                    </div>
                                </div>

                                <hr className="my-4 border-amber-200/70 dark:border-amber-500/20" />

                                <div className="space-y-3">
                                    <div className="flex items-center justify-between text-xs sm:text-sm">
                                        <span className="text-slate-700 dark:text-slate-300">
                                            Layer Peta LP2B &amp; LSD Aktif
                                        </span>
                                        <span className="font-bold text-[#0F172A] dark:text-white">
                                            {portalStats.activeMaps} File
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs sm:text-sm">
                                        <span className="text-slate-700 dark:text-slate-300">
                                            Basis Data Penyakit Keswan
                                        </span>
                                        <span className="font-bold text-[#0F172A] dark:text-white">
                                            {portalStats.activeDiseases}{' '}
                                            Penyakit
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs sm:text-sm">
                                        <span className="text-slate-700 dark:text-slate-300">
                                            Total Skrining Cek Keswan
                                        </span>
                                        <span className="font-bold text-[#0F172A] dark:text-white">
                                            {portalStats.keswanChecks.toLocaleString(
                                                'id-ID',
                                            )}{' '}
                                            Kali
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 flex items-center justify-between border-t border-amber-200/60 pt-3 dark:border-amber-500/20">
                                <Link
                                    href={home()}
                                    className="text-xs font-bold text-[#A16207] hover:underline sm:text-sm dark:text-amber-300"
                                >
                                    Buka Portal Layanan Publik
                                </Link>
                                <ArrowRight
                                    className="size-4 text-[#A16207] dark:text-amber-300"
                                    strokeWidth={1.75}
                                />
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== SECTION 2: GRAFIK PENGUNJUNG LAYANAN ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                        <div className="flex items-center gap-2.5">
                            <span className="size-2 rounded-full bg-primary" />
                            <BarChart3 className="size-4 text-primary" />
                            <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                                Grafik Asal &amp; Tren Pengunjung Layanan
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-border dark:bg-secondary">
                                {DAY_FILTERS.map((f) => (
                                    <button
                                        key={f.days}
                                        type="button"
                                        onClick={() =>
                                            router.get(
                                                '/dashboard',
                                                { days: f.days },
                                                {
                                                    preserveState: true,
                                                    preserveScroll: true,
                                                },
                                            )
                                        }
                                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                            selectedDays === f.days
                                                ? 'bg-white text-primary shadow-xs dark:bg-card'
                                                : 'text-slate-600 hover:text-[#1E293B] dark:text-muted-foreground'
                                        }`}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>

                            <a
                                href={`/dashboard/visitors/export?days=${selectedDays}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-[#EAF4FF]/70 px-3.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-[#EAF4FF] dark:border-primary/30 dark:bg-primary/15"
                            >
                                <Download className="size-3.5" />
                                <span>Export CSV</span>
                            </a>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
                        {/* Left (7 cols): Distribusi Asal Pengunjung */}
                        <div className="space-y-4 lg:col-span-7">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                    Distribusi Kategori Asal Pengunjung
                                </h3>
                                <span className="font-mono text-xs text-slate-500">
                                    Total: {visitorStats.period} pengunjung
                                </span>
                            </div>

                            <div className="space-y-3">
                                {visitorStats.categories.map((cat) => (
                                    <div key={cat.key} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                                                {cat.label}
                                            </span>
                                            <span className="font-mono font-bold text-[#0F172A] dark:text-foreground">
                                                {cat.count.toLocaleString(
                                                    'id-ID',
                                                )}{' '}
                                                <span className="font-normal text-slate-500">
                                                    ({cat.percent}%)
                                                </span>
                                            </span>
                                        </div>
                                        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                            <div
                                                className="h-full rounded-full bg-[#1D85E5] transition-all duration-300"
                                                style={{
                                                    width: `${cat.percent}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Right (5 cols): Tren Harian & Layanan Populer */}
                        <div className="space-y-5 lg:col-span-5">
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-border dark:bg-secondary/30">
                                <div className="mb-3 flex items-center justify-between">
                                    <h3 className="text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                                        Tren Kunjungan Harian (
                                        {visitorStats.dailyTrend.length} Hari)
                                    </h3>
                                    <span className="font-mono text-[11px] text-slate-500">
                                        Maks: {maxDailyCount}/hari
                                    </span>
                                </div>

                                {/* Compact Vertical Bar Chart */}
                                <div className="flex h-36 items-end gap-1.5 pt-4">
                                    {visitorStats.dailyTrend.map((day) => {
                                        const heightPct =
                                            day.count > 0
                                                ? Math.max(
                                                      12,
                                                      Math.round(
                                                          (day.count /
                                                              maxDailyCount) *
                                                              100,
                                                      ),
                                                  )
                                                : 4;
                                        return (
                                            <div
                                                key={day.date}
                                                className="group flex flex-1 flex-col items-center gap-1.5"
                                                title={`${day.label}: ${day.count} pengunjung`}
                                            >
                                                <div className="flex h-28 w-full items-end justify-center">
                                                    <div
                                                        className={`w-full max-w-[22px] rounded-t-md transition-all ${
                                                            day.count > 0
                                                                ? 'bg-[#1D85E5] group-hover:bg-[#0066CC]'
                                                                : 'bg-slate-200 dark:bg-slate-700'
                                                        }`}
                                                        style={{
                                                            height: `${heightPct}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="truncate text-[9px] font-medium text-slate-500">
                                                    {day.label.split(' ')[0]}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Layanan Paling Diakses */}
                            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-border dark:bg-secondary/30">
                                <h3 className="text-xs font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                                    Halaman Masuk Pengunjung
                                </h3>
                                {visitorStats.pages.length === 0 ? (
                                    <p className="text-xs text-slate-500">
                                        Belum ada data kunjungan pada periode
                                        ini.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {visitorStats.pages.map((p) => (
                                            <div
                                                key={p.path}
                                                className="flex items-center justify-between text-xs"
                                            >
                                                <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                                                    {p.label}
                                                </span>
                                                <span className="font-mono font-bold text-[#0F172A] dark:text-foreground">
                                                    {p.count} ({p.percent}%)
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== SECTION 3: AKSES CEPAT MODUL ==================== */}
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:p-6 dark:border-border dark:bg-card">
                    <div className="flex items-center gap-2.5">
                        <span className="size-2 rounded-full bg-primary" />
                        <h2 className="text-base font-bold text-[#1E293B] sm:text-lg dark:text-foreground">
                            Akses Cepat Modul &amp; Pengaturan
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <Link
                            href={spatialMapsIndex()}
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                    <Sprout className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Kelola LP2B &amp; LSD
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Unggah &amp; kelola KMZ/GeoJSON
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href="/admin/keswan/penyakit"
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#A16207] dark:bg-amber-500/20 dark:text-amber-300">
                                    <Stethoscope className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Kelola Keswan
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Penyakit, master obat &amp; artikel
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>

                        <Link
                            href="/admin/hak-akses"
                            className="group flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-secondary/40 dark:hover:bg-accent"
                        >
                            <div className="flex items-center gap-3">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                                    <KeyRound className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Matriks Hak Akses
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Role, izin modul &amp; akun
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
                                    <Globe className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Portal Layanan Publik
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Lihat halaman publik DKPP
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
                                    <UserCog className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Profil Akun
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Ubah nama &amp; email operator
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
                                    <ShieldCheck className="size-5" />
                                </span>
                                <div>
                                    <p className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                        Keamanan &amp; 2FA
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Passkey, password &amp; 2FA
                                    </p>
                                </div>
                            </div>
                            <ChevronRight className="size-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                        </Link>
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
