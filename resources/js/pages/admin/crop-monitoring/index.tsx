import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Download,
    Droplets,
    Edit3,
    FileSpreadsheet,
    MapPin,
    Plus,
    Save,
    Search,
    Sprout,
    Trash2,
    Upload,
    Wheat,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CommodityItem {
    id: number;
    name: string;
    slug: string;
    harvest_days: number;
    default_productivity_ton_ha: number;
    is_active: boolean;
}

interface ReportItem {
    id: number;
    scope_level: 'desa' | 'kecamatan';
    kecamatan: string;
    desa: string | null;
    commodity_id: number;
    commodity_name: string;
    harvest_days: number;
    season_year: number;
    season_type: string;
    planting_date: string;
    expected_harvest_date: string;
    planting_area_ha: number;
    drought_area_ha: number;
    puso_area_ha: number;
    drought_severity: string;
    notes: string | null;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface PaginatedReports {
    data: ReportItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: PaginationLink[];
}

interface AdminCropMonitoringProps {
    reports: PaginatedReports;
    summary: {
        totalReports: number;
        totalPlantingHa: number;
        totalDroughtHa: number;
        totalPusoHa: number;
        readySoonCount: number;
    };
    commodities: CommodityItem[];
    kecamatanList: string[];
    villagesByKecamatan: Record<string, Array<{ desa: string; luas_ha: number }>>;
    filters: {
        search: string;
        kecamatan: string;
        season: string;
        scope_level: string;
        year: number | null;
        per_page: number;
    };
    currentYear: number;
}

function computeHarvestPreview(plantingDate: string, harvestDays: number): string {
    if (!plantingDate || !harvestDays) return '';
    const d = new Date(`${plantingDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + harvestDays);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatNumber(n: number): string {
    return n.toLocaleString('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
    });
}

export default function AdminCropMonitoringIndex({
    reports,
    summary,
    commodities,
    kecamatanList,
    villagesByKecamatan,
    filters,
    currentYear,
}: AdminCropMonitoringProps) {
    const { auth } = usePage().props;
    const flash = (usePage().props as { flash?: { status?: string } }).flash;
    const canManage = (auth?.permissions ?? []).includes('crop_monitoring.manage');

    const [search, setSearch] = useState(filters.search);
    const [kecFilter, setKecFilter] = useState(filters.kecamatan || 'ALL');
    const [seasonFilter, setSeasonFilter] = useState(filters.season || 'ALL');
    const [scopeFilter, setScopeFilter] = useState(filters.scope_level || 'ALL');
    const [perPage, setPerPage] = useState(filters.per_page || 15);

    const [reportModalOpen, setReportModalOpen] = useState(false);
    const [editingReport, setEditingReport] = useState<ReportItem | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [commodityModalOpen, setCommodityModalOpen] = useState(false);

    const defaultKec = kecamatanList[0] ?? '';
    const defaultDesa = villagesByKecamatan[defaultKec]?.[0]?.desa ?? '';
    const defaultCommodityId = commodities[0]?.id ?? 0;

    const reportForm = useForm({
        scope_level: 'desa' as 'desa' | 'kecamatan',
        kecamatan: defaultKec,
        desa: defaultDesa,
        commodity_id: defaultCommodityId,
        season_year: currentYear,
        season_type: 'MT1',
        planting_date: new Date().toISOString().slice(0, 10),
        expected_harvest_date: '',
        planting_area_ha: '0',
        drought_area_ha: '0',
        puso_area_ha: '0',
        drought_severity: 'none',
        notes: '',
    });

    const commodityForm = useForm({
        name: '',
        harvest_days: '115',
        default_productivity_ton_ha: '6.5',
    });

    const csvForm = useForm<{ csv_file: File | null }>({
        csv_file: null,
    });

    const availableVillages = useMemo(() => {
        return villagesByKecamatan[reportForm.data.kecamatan] ?? [];
    }, [villagesByKecamatan, reportForm.data.kecamatan]);

    const selectedCommodity = useMemo(() => {
        return commodities.find(
            (c) => c.id === Number(reportForm.data.commodity_id),
        );
    }, [commodities, reportForm.data.commodity_id]);

    const autoHarvestDate = useMemo(() => {
        return computeHarvestPreview(
            reportForm.data.planting_date,
            selectedCommodity?.harvest_days ?? 115,
        );
    }, [reportForm.data.planting_date, selectedCommodity]);

    const applyFilter = (e?: FormEvent, nextPerPage?: number) => {
        e?.preventDefault();
        router.get(
            '/admin/tanam',
            {
                search: search.trim() || undefined,
                kecamatan: kecFilter !== 'ALL' ? kecFilter : undefined,
                season: seasonFilter !== 'ALL' ? seasonFilter : undefined,
                scope_level: scopeFilter !== 'ALL' ? scopeFilter : undefined,
                per_page: nextPerPage ?? perPage,
            },
            { preserveScroll: true, preserveState: true },
        );
    };

    const goToPageUrl = (url: string | null) => {
        if (!url) return;
        router.get(url, {}, { preserveScroll: true, preserveState: true });
    };

    const openCreateModal = () => {
        setEditingReport(null);
        reportForm.setData({
            scope_level: 'desa',
            kecamatan: defaultKec,
            desa: defaultDesa,
            commodity_id: defaultCommodityId,
            season_year: currentYear,
            season_type: 'MT1',
            planting_date: new Date().toISOString().slice(0, 10),
            expected_harvest_date: '',
            planting_area_ha: '',
            drought_area_ha: '0',
            puso_area_ha: '0',
            drought_severity: 'none',
            notes: '',
        });
        reportForm.clearErrors();
        setReportModalOpen(true);
    };

    const openEditModal = (rep: ReportItem) => {
        setEditingReport(rep);
        const firstDesa = villagesByKecamatan[rep.kecamatan]?.[0]?.desa ?? '';
        reportForm.setData({
            scope_level: rep.scope_level || (rep.desa ? 'desa' : 'kecamatan'),
            kecamatan: rep.kecamatan,
            desa: rep.desa ?? firstDesa,
            commodity_id: rep.commodity_id,
            season_year: rep.season_year,
            season_type: rep.season_type,
            planting_date: rep.planting_date,
            expected_harvest_date: rep.expected_harvest_date,
            planting_area_ha: String(rep.planting_area_ha),
            drought_area_ha: String(rep.drought_area_ha),
            puso_area_ha: String(rep.puso_area_ha),
            drought_severity: rep.drought_severity || 'none',
            notes: rep.notes ?? '',
        });
        reportForm.clearErrors();
        setReportModalOpen(true);
    };

    const handleSubmitReport = (e: FormEvent) => {
        e.preventDefault();
        if (editingReport) {
            reportForm.patch(`/admin/tanam/${editingReport.id}`, {
                preserveScroll: true,
                onSuccess: () => setReportModalOpen(false),
            });
        } else {
            reportForm.post('/admin/tanam', {
                preserveScroll: true,
                onSuccess: () => setReportModalOpen(false),
            });
        }
    };

    const handleDeleteReport = (rep: ReportItem) => {
        const label =
            rep.scope_level === 'kecamatan' || !rep.desa
                ? `Rekap Kecamatan ${rep.kecamatan}`
                : `Desa ${rep.desa} (Kec. ${rep.kecamatan})`;
        if (!window.confirm(`Hapus data laporan ${label}?`)) {
            return;
        }
        router.delete(`/admin/tanam/${rep.id}`, { preserveScroll: true });
    };

    const handleSubmitCommodity = (e: FormEvent) => {
        e.preventDefault();
        commodityForm.post('/admin/tanam/commodities', {
            preserveScroll: true,
            onSuccess: () => {
                commodityForm.reset();
                setCommodityModalOpen(false);
            },
        });
    };

    const handleSubmitCsv = (e: FormEvent) => {
        e.preventDefault();
        csvForm.post('/admin/tanam/import-csv', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                csvForm.reset();
                setImportModalOpen(false);
            },
        });
    };

    return (
        <>
            <Head title="Kelola Tanam, Kekeringan & Puso — Admin SI Ketan AYU" />

            <div className="space-y-5">
                {/* Blue Gradient Page Banner Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#4A9BE8] px-6 py-4 text-white">
                        <div className="relative z-10 flex flex-wrap items-center gap-3">
                            <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                                Kelola Sebaran Tanam, Kekeringan &amp; Puso
                            </h1>
                            <span className="inline-flex items-center rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-medium text-blue-50">
                                Level Desa &amp; Kecamatan • 317 Desa / 31
                                Kecamatan
                            </span>
                        </div>
                        <div className="relative z-10 flex flex-wrap items-center gap-2">
                            <a
                                href="/admin/tanam/template-csv"
                                className="inline-flex h-8.5 items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-white/25"
                            >
                                <Download className="size-3.5" />
                                Template CSV
                            </a>
                            {canManage && (
                                <>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        onClick={() => setImportModalOpen(true)}
                                        className="h-8.5 gap-1.5 rounded-xl text-xs"
                                    >
                                        <Upload className="size-3.5" />
                                        Import CSV
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        onClick={() =>
                                            setCommodityModalOpen(true)
                                        }
                                        className="h-8.5 gap-1.5 rounded-xl text-xs"
                                    >
                                        <Wheat className="size-3.5" />
                                        + Komoditas
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={openCreateModal}
                                        className="h-8.5 gap-1.5 rounded-xl bg-[#F59E0B] text-xs font-bold text-slate-900 hover:bg-amber-400"
                                    >
                                        <Plus className="size-3.5" />
                                        Tambah Laporan Desa
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {flash?.status && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                        {flash.status}
                    </div>
                )}

                {/* 4 Compact KPI Cards */}
                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-xs dark:border-emerald-500/25 dark:from-emerald-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Total Luas Tanam
                            </span>
                            <Sprout className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {formatNumber(summary.totalPlantingHa)} Ha
                        </p>
                        <p className="text-[11px] text-slate-500">
                            {summary.totalReports} laporan desa
                        </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] to-white p-4 shadow-xs dark:border-amber-500/25 dark:from-amber-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Mendekati Panen (±14 Hr)
                            </span>
                            <Wheat className="size-4 text-[#A16207]" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {summary.readySoonCount} Desa
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Otomatis dari Tgl Tanam + HST
                        </p>
                    </div>

                    <div className="rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50 to-white p-4 shadow-xs dark:border-orange-500/25 dark:from-orange-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Total Kekeringan
                            </span>
                            <Droplets className="size-4 text-orange-600" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {formatNumber(summary.totalDroughtHa)} Ha
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Akumulasi seluruh desa
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 to-white p-4 shadow-xs dark:border-rose-500/25 dark:from-rose-950/35 dark:to-card">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                Total Puso
                            </span>
                            <AlertTriangle className="size-4 text-rose-600" />
                        </div>
                        <p className="mt-1.5 text-lg font-extrabold text-[#0F172A] dark:text-white">
                            {formatNumber(summary.totalPusoHa)} Ha
                        </p>
                        <p className="text-[11px] text-slate-500">
                            Gagal panen tercatat
                        </p>
                    </div>
                </div>

                {/* Filter & Table Section */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <form
                        onSubmit={applyFilter}
                        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-border"
                    >
                        <div className="flex flex-1 flex-wrap items-center gap-2.5">
                            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama desa / kecamatan..."
                                    className="h-9 rounded-xl pl-8 text-xs"
                                />
                            </div>
                            <select
                                value={kecFilter}
                                onChange={(e) => setKecFilter(e.target.value)}
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Kecamatan</option>
                                {kecamatanList.map((k) => (
                                    <option key={k} value={k}>
                                        Kec. {k}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={seasonFilter}
                                onChange={(e) =>
                                    setSeasonFilter(e.target.value)
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Musim</option>
                                <option value="MT1">MT1</option>
                                <option value="MT2">MT2</option>
                                <option value="MT3">MT3</option>
                            </select>
                            <select
                                value={scopeFilter}
                                onChange={(e) => setScopeFilter(e.target.value)}
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Cakupan</option>
                                <option value="desa">Level Desa</option>
                                <option value="kecamatan">
                                    Level Kecamatan
                                </option>
                            </select>
                            <Button
                                type="submit"
                                size="sm"
                                className="h-9 rounded-xl px-4 text-xs"
                            >
                                Terapkan
                            </Button>
                        </div>

                        <div className="flex items-center gap-2">
                            <select
                                value={perPage}
                                onChange={(e) => {
                                    const next = Number(e.target.value);
                                    setPerPage(next);
                                    applyFilter(undefined, next);
                                }}
                                aria-label="Jumlah data per halaman"
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value={15}>15 / hal</option>
                                <option value={30}>30 / hal</option>
                                <option value={50}>50 / hal</option>
                                <option value={100}>100 / hal</option>
                            </select>
                            <Badge variant="secondary" className="text-[11px]">
                                {reports.total} total data
                            </Badge>
                        </div>
                    </form>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:border-border dark:bg-secondary/40 dark:text-slate-300">
                                <tr>
                                    <th className="px-4 py-3">
                                        Desa / Kecamatan
                                    </th>
                                    <th className="px-4 py-3">
                                        Komoditas &amp; Musim
                                    </th>
                                    <th className="px-4 py-3">
                                        Tgl Tanam → Est. Panen
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Tanam (Ha)
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Kering (Ha)
                                    </th>
                                    <th className="px-4 py-3 text-right">
                                        Puso (Ha)
                                    </th>
                                    {canManage && (
                                        <th className="px-4 py-3 text-right">
                                            Aksi
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-border">
                                {reports.data.map((rep) => (
                                    <tr
                                        key={rep.id}
                                        className="hover:bg-slate-50/80 dark:hover:bg-secondary/20"
                                    >
                                        <td className="px-4 py-2.5">
                                            {rep.scope_level === 'kecamatan' ||
                                            !rep.desa ? (
                                                <div className="space-y-0.5">
                                                    <span className="inline-flex rounded-md bg-[#EAF4FF] px-1.5 py-0.5 text-[10px] font-bold text-primary">
                                                        Rekap Kecamatan
                                                    </span>
                                                    <p className="font-bold text-[#0F172A] dark:text-white">
                                                        Kec. {rep.kecamatan}
                                                    </p>
                                                </div>
                                            ) : (
                                                <>
                                                    <p className="font-bold text-[#0F172A] dark:text-white">
                                                        {rep.desa}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        Kec. {rep.kecamatan}
                                                    </p>
                                                </>
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5">
                                            <p className="font-semibold text-slate-700 dark:text-slate-200">
                                                {rep.commodity_name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {rep.season_type} •{' '}
                                                {rep.season_year} (
                                                {rep.harvest_days} HST)
                                            </p>
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                            {rep.planting_date} →{' '}
                                            <strong className="text-primary">
                                                {rep.expected_harvest_date}
                                            </strong>
                                        </td>
                                        <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                                            {formatNumber(rep.planting_area_ha)}
                                        </td>
                                        <td className="px-4 py-2.5 text-right font-semibold text-orange-600 dark:text-orange-300">
                                            {rep.drought_area_ha > 0
                                                ? formatNumber(
                                                      rep.drought_area_ha,
                                                  )
                                                : '-'}
                                        </td>
                                        <td className="px-4 py-2.5 text-right font-semibold text-rose-600 dark:text-rose-300">
                                            {rep.puso_area_ha > 0
                                                ? formatNumber(rep.puso_area_ha)
                                                : '-'}
                                        </td>
                                        {canManage && (
                                            <td className="px-4 py-2.5 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-7.5 rounded-lg text-slate-600 hover:text-primary"
                                                        onClick={() =>
                                                            openEditModal(rep)
                                                        }
                                                    >
                                                        <Edit3 className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-7.5 rounded-lg text-slate-600 hover:text-rose-600"
                                                        onClick={() =>
                                                            handleDeleteReport(
                                                                rep,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                                {reports.data.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={canManage ? 7 : 6}
                                            className="px-4 py-8 text-center text-xs text-slate-500"
                                        >
                                            Belum ada data laporan desa.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    {reports.total > 0 && (
                        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row dark:border-border dark:bg-secondary/30">
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                                Menampilkan{' '}
                                <strong className="text-[#0F172A] dark:text-white">
                                    {reports.from ?? 0}–{reports.to ?? 0}
                                </strong>{' '}
                                dari{' '}
                                <strong className="text-[#0F172A] dark:text-white">
                                    {reports.total}
                                </strong>{' '}
                                laporan (Halaman {reports.current_page} dari{' '}
                                {reports.last_page})
                            </p>

                            <div className="flex flex-wrap items-center gap-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={!reports.prev_page_url}
                                    onClick={() =>
                                        goToPageUrl(reports.prev_page_url)
                                    }
                                    className="h-8 gap-1 rounded-lg px-2.5 text-xs"
                                >
                                    <ChevronLeft className="size-3.5" />
                                    Sebelumnya
                                </Button>

                                {reports.links
                                    .slice(1, -1)
                                    .map((link, index) => (
                                        <button
                                            key={`${link.label}-${index}`}
                                            type="button"
                                            disabled={!link.url || link.active}
                                            onClick={() =>
                                                goToPageUrl(link.url)
                                            }
                                            className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition ${
                                                link.active
                                                    ? 'border-primary bg-primary text-white shadow-xs'
                                                    : link.url
                                                      ? 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-border dark:bg-card dark:text-slate-200'
                                                      : 'border-transparent bg-transparent text-slate-400'
                                            }`}
                                        >
                                            {link.label}
                                        </button>
                                    ))}

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={!reports.next_page_url}
                                    onClick={() =>
                                        goToPageUrl(reports.next_page_url)
                                    }
                                    className="h-8 gap-1 rounded-lg px-2.5 text-xs"
                                >
                                    Berikutnya
                                    <ChevronRight className="size-3.5" />
                                </Button>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            {/* Modal Tambah / Edit Laporan Desa */}
            <Dialog open={reportModalOpen} onOpenChange={setReportModalOpen}>
                <DialogContent className="max-w-2xl overflow-hidden rounded-2xl p-0">
                    {/* GovTech Blue Gradient Modal Header */}
                    <div className="bg-gradient-to-r from-[#0A4785] via-[#1360B0] to-[#2574C7] px-6 py-4 text-white">
                        <div className="flex items-center gap-3 pr-6">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15">
                                {editingReport ? (
                                    <Edit3 className="size-5 text-amber-300" />
                                ) : (
                                    <Sprout className="size-5 text-amber-300" />
                                )}
                            </div>
                            <DialogHeader className="space-y-0.5 text-left">
                                <DialogTitle className="text-base font-bold text-white">
                                    {editingReport
                                        ? editingReport.scope_level ===
                                              'kecamatan' || !editingReport.desa
                                            ? `Edit Laporan — Kec. ${editingReport.kecamatan}`
                                            : `Edit Laporan — Desa ${editingReport.desa}`
                                        : 'Tambah Laporan Tanam, Kekeringan & Puso'}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-blue-100/90">
                                    Pilih cakupan Level Desa atau Level
                                    Kecamatan. Perkiraan panen dihitung otomatis
                                    berdasarkan HST komoditas.
                                </DialogDescription>
                            </DialogHeader>
                        </div>
                    </div>

                    <form onSubmit={handleSubmitReport} className="flex flex-col">
                        <div className="max-h-[72vh] space-y-4 overflow-y-auto bg-[#F4F7FA] p-5 dark:bg-background">
                            {/* Section 1: Lokasi & Komoditas */}
                            <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-border dark:bg-card">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-border">
                                    <div className="flex items-center gap-2">
                                        <span className="flex size-6 items-center justify-center rounded-lg bg-[#EAF4FF] text-primary">
                                            <MapPin className="size-3.5" />
                                        </span>
                                        <h3 className="text-xs font-bold tracking-wide text-[#0F172A] uppercase dark:text-white">
                                            1. Cakupan Wilayah &amp; Komoditas
                                        </h3>
                                    </div>

                                    {/* Scope Level Toggle: Desa vs Kecamatan */}
                                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-border dark:bg-secondary">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                reportForm.setData(
                                                    'scope_level',
                                                    'desa',
                                                )
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1 text-[11px] font-bold transition ${
                                                reportForm.data.scope_level ===
                                                'desa'
                                                    ? 'bg-primary text-white shadow-xs'
                                                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                            }`}
                                        >
                                            Level Desa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                reportForm.setData(
                                                    'scope_level',
                                                    'kecamatan',
                                                )
                                            }
                                            className={`cursor-pointer rounded-lg px-3 py-1 text-[11px] font-bold transition ${
                                                reportForm.data.scope_level ===
                                                'kecamatan'
                                                    ? 'bg-primary text-white shadow-xs'
                                                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                            }`}
                                        >
                                            Level Kecamatan
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div
                                        className={`space-y-1.5 ${reportForm.data.scope_level === 'kecamatan' ? 'sm:col-span-2' : ''}`}
                                    >
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Kecamatan{' '}
                                            <span className="text-rose-500">
                                                *
                                            </span>
                                        </Label>
                                        <select
                                            value={reportForm.data.kecamatan}
                                            onChange={(e) => {
                                                const nextKec = e.target.value;
                                                const firstDesa =
                                                    villagesByKecamatan[
                                                        nextKec
                                                    ]?.[0]?.desa ?? '';
                                                reportForm.setData({
                                                    ...reportForm.data,
                                                    kecamatan: nextKec,
                                                    desa: firstDesa,
                                                });
                                            }}
                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                            required
                                        >
                                            {kecamatanList.map((k) => (
                                                <option key={k} value={k}>
                                                    Kec. {k}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {reportForm.data.scope_level === 'desa' ? (
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                                Desa / Kelurahan{' '}
                                                <span className="text-rose-500">
                                                    *
                                                </span>
                                            </Label>
                                            <select
                                                value={reportForm.data.desa}
                                                onChange={(e) =>
                                                    reportForm.setData(
                                                        'desa',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                                required
                                            >
                                                {availableVillages.map((v) => (
                                                    <option
                                                        key={v.desa}
                                                        value={v.desa}
                                                    >
                                                        {v.desa}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-blue-200/70 bg-[#EAF4FF]/60 px-3.5 py-2.5 text-[11px] text-slate-700 sm:col-span-2 dark:border-primary/30 dark:bg-primary/15 dark:text-slate-200">
                                            Data akan disimpan sebagai{' '}
                                            <strong className="text-primary">
                                                Rekap Tingkat Kecamatan
                                            </strong>{' '}
                                            dan langsung tampil pada peta Level
                                            Kecamatan (maupun sebagai pewarisan
                                            status di Level Desa bila belum ada
                                            rincian per desa).
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                    <div className="space-y-1.5 sm:col-span-6">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Komoditas / Varietas{' '}
                                            <span className="text-rose-500">*</span>
                                        </Label>
                                        <select
                                            value={reportForm.data.commodity_id}
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'commodity_id',
                                                    Number(e.target.value),
                                                )
                                            }
                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                            required
                                        >
                                            {commodities.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name} ({c.harvest_days} HST)
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-3">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Musim Tanam
                                        </Label>
                                        <select
                                            value={reportForm.data.season_type}
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'season_type',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                        >
                                            <option value="MT1">MT 1</option>
                                            <option value="MT2">MT 2</option>
                                            <option value="MT3">MT 3</option>
                                        </select>
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-3">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Tahun{' '}
                                            <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input
                                            type="number"
                                            value={reportForm.data.season_year}
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'season_year',
                                                    Number(e.target.value),
                                                )
                                            }
                                            className="h-10 rounded-xl bg-slate-50/70 text-xs font-medium focus:bg-white"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 2: Jadwal Tanam & Perkiraan Panen */}
                            <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-border dark:bg-card">
                                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-border">
                                    <span className="flex size-6 items-center justify-center rounded-lg bg-amber-50 text-[#A16207]">
                                        <Calendar className="size-3.5" />
                                    </span>
                                    <h3 className="text-xs font-bold tracking-wide text-[#0F172A] uppercase dark:text-white">
                                        2. Jadwal Tanam &amp; Perkiraan Panen
                                    </h3>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Tanggal Tanam{' '}
                                            <span className="text-rose-500">*</span>
                                        </Label>
                                        <Input
                                            type="date"
                                            value={reportForm.data.planting_date}
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'planting_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 rounded-xl bg-slate-50/70 text-xs font-medium focus:bg-white"
                                            required
                                        />
                                        {reportForm.errors.planting_date && (
                                            <p className="text-[11px] text-rose-600">
                                                {reportForm.errors.planting_date}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Perkiraan Panen (Manual / Opsional)
                                        </Label>
                                        <Input
                                            type="date"
                                            value={
                                                reportForm.data
                                                    .expected_harvest_date
                                            }
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'expected_harvest_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 rounded-xl bg-slate-50/70 text-xs font-medium focus:bg-white"
                                        />
                                        {reportForm.errors
                                            .expected_harvest_date && (
                                            <p className="text-[11px] text-rose-600">
                                                {
                                                    reportForm.errors
                                                        .expected_harvest_date
                                                }
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/70 bg-[#EAF4FF]/70 px-3.5 py-2.5 text-xs dark:border-primary/30 dark:bg-primary/15">
                                    <span className="text-slate-700 dark:text-slate-200">
                                        Estimasi panen otomatis (
                                        <strong>
                                            {selectedCommodity?.harvest_days ??
                                                115}{' '}
                                            HST
                                        </strong>
                                        ):
                                    </span>
                                    <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-primary shadow-2xs dark:bg-card">
                                        {autoHarvestDate || '-'}
                                    </span>
                                </div>
                            </div>

                            {/* Section 3: Luas Tanam, Kekeringan, Puso & Catatan */}
                            <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-border dark:bg-card">
                                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-border">
                                    <span className="flex size-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                                        <Wheat className="size-3.5" />
                                    </span>
                                    <h3 className="text-xs font-bold tracking-wide text-[#0F172A] uppercase dark:text-white">
                                        3. Luas Tanam, Kekeringan &amp; Puso
                                    </h3>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="space-y-1.5 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/20">
                                        <Label className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                                            Luas Tanam{' '}
                                            <span className="text-rose-500">*</span>
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                placeholder="0.00"
                                                value={
                                                    reportForm.data
                                                        .planting_area_ha
                                                }
                                                onChange={(e) =>
                                                    reportForm.setData(
                                                        'planting_area_ha',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-9.5 rounded-xl bg-white pr-9 text-xs font-semibold"
                                                required
                                            />
                                            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] font-bold text-emerald-700">
                                                Ha
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 rounded-xl border border-orange-200/70 bg-orange-50/40 p-3 dark:border-orange-500/25 dark:bg-orange-950/20">
                                        <Label className="text-xs font-bold text-orange-800 dark:text-orange-300">
                                            Luas Kekeringan
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                placeholder="0.00"
                                                value={
                                                    reportForm.data
                                                        .drought_area_ha
                                                }
                                                onChange={(e) =>
                                                    reportForm.setData(
                                                        'drought_area_ha',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-9.5 rounded-xl bg-white pr-9 text-xs font-semibold"
                                            />
                                            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] font-bold text-orange-700">
                                                Ha
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-500/25 dark:bg-rose-950/20">
                                        <Label className="text-xs font-bold text-rose-800 dark:text-rose-300">
                                            Luas Puso
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                placeholder="0.00"
                                                value={
                                                    reportForm.data.puso_area_ha
                                                }
                                                onChange={(e) =>
                                                    reportForm.setData(
                                                        'puso_area_ha',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-9.5 rounded-xl bg-white pr-9 text-xs font-semibold"
                                            />
                                            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] font-bold text-rose-700">
                                                Ha
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                    <div className="space-y-1.5 sm:col-span-4">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Tingkat Kekeringan
                                        </Label>
                                        <select
                                            value={
                                                reportForm.data.drought_severity
                                            }
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'drought_severity',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                        >
                                            <option value="none">
                                                Tidak Ada (Aman)
                                            </option>
                                            <option value="ringan">Ringan</option>
                                            <option value="sedang">Sedang</option>
                                            <option value="berat">Berat</option>
                                        </select>
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-8">
                                        <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Catatan Lapangan PPL
                                        </Label>
                                        <textarea
                                            rows={2}
                                            value={reportForm.data.notes}
                                            onChange={(e) =>
                                                reportForm.setData(
                                                    'notes',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Tuliskan kondisi irigasi, serangan OPT, atau rekomendasi penanganan (opsional)..."
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 transition focus:border-primary focus:bg-white focus:outline-none dark:border-border dark:bg-secondary dark:text-foreground"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Sticky Modal Footer */}
                        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5 dark:border-border dark:bg-card">
                            <p className="hidden text-[11px] text-slate-500 sm:block">
                                Kolom bertanda{' '}
                                <span className="font-bold text-rose-500">*</span>{' '}
                                wajib diisi.
                            </p>
                            <div className="ml-auto flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-9 rounded-xl px-4 text-xs"
                                    onClick={() => setReportModalOpen(false)}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={reportForm.processing}
                                    className="h-9 gap-1.5 rounded-xl px-5 text-xs font-semibold"
                                >
                                    <Save className="size-3.5" />
                                    {editingReport
                                        ? 'Simpan Perubahan'
                                        : 'Simpan Laporan'}
                                </Button>
                            </div>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Import CSV */}
            <Dialog open={importModalOpen} onOpenChange={setImportModalOpen}>
                <DialogContent className="max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <FileSpreadsheet className="size-5 text-primary" />
                            Import Massal Laporan Desa (CSV)
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Unggah file CSV sesuai format template untuk
                            memperbarui data puluhan/ratusan desa sekaligus.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmitCsv} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs">File CSV</Label>
                            <Input
                                type="file"
                                accept=".csv,text/csv"
                                onChange={(e) =>
                                    csvForm.setData(
                                        'csv_file',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                required
                                className="rounded-xl text-xs"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setImportModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={csvForm.processing}
                            >
                                Import Sekarang
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Tambah Komoditas */}
            <Dialog
                open={commodityModalOpen}
                onOpenChange={setCommodityModalOpen}
            >
                <DialogContent className="max-w-md rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Tambah Master Komoditas &amp; HST</DialogTitle>
                        <DialogDescription className="text-xs">
                            Umur panen (HST) digunakan untuk menghitung
                            perkiraan tanggal panen secara otomatis.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleSubmitCommodity} className="space-y-3">
                        <div className="space-y-1.5">
                            <Label className="text-xs">Nama Komoditas</Label>
                            <Input
                                value={commodityForm.data.name}
                                onChange={(e) =>
                                    commodityForm.setData(
                                        'name',
                                        e.target.value,
                                    )
                                }
                                placeholder="Misal: Padi Inpari 42"
                                className="h-9.5 rounded-xl text-xs"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs">
                                    Umur Panen (HST)
                                </Label>
                                <Input
                                    type="number"
                                    min="30"
                                    max="365"
                                    value={commodityForm.data.harvest_days}
                                    onChange={(e) =>
                                        commodityForm.setData(
                                            'harvest_days',
                                            e.target.value,
                                        )
                                    }
                                    className="h-9.5 rounded-xl text-xs"
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs">
                                    Produktivitas (Ton/Ha)
                                </Label>
                                <Input
                                    type="number"
                                    step="0.1"
                                    min="0.1"
                                    value={
                                        commodityForm.data
                                            .default_productivity_ton_ha
                                    }
                                    onChange={(e) =>
                                        commodityForm.setData(
                                            'default_productivity_ton_ha',
                                            e.target.value,
                                        )
                                    }
                                    className="h-9.5 rounded-xl text-xs"
                                    required
                                />
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setCommodityModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={commodityForm.processing}
                            >
                                Simpan Komoditas
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
