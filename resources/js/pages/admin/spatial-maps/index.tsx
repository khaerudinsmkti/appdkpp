import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    Download,
    Eye,
    FileCode2,
    Filter,
    FolderUp,
    Layers,
    MapPin,
    MapPinned,
    Power,
    RefreshCw,
    Sprout,
    Trash2,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import InteractiveGisMap from '@/components/interactive-gis-map';
import { PageBanner } from '@/components/page-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    type GeoJsonFeatureCollection,
    type SpatialMapItem,
} from '@/lib/geo-utils';
import {
    convertSpatialFileInBrowser,
    encodeFileIntoChunks,
} from '@/lib/kmz-converter';
import {
    destroy as destroySpatialMap,
    index as spatialMapsIndex,
    toggle as toggleSpatialMap,
} from '@/routes/spatial-maps';

const DEFAULT_KECAMATAN_LIST = [
    'ANJATAN',
    'ARAHAN',
    'BALONGAN',
    'BANGODUA',
    'BONGAS',
    'CANTIGI',
    'CIKEDUNG',
    'GABUSWETAN',
    'GANTAR',
    'HAURGEULIS',
    'INDRAMAYU',
    'JATIBARANG',
    'JUNTINYUAT',
    'KANDANGHAUR',
    'KARANGAMPEL',
    'KEDOKAN BUNDER',
    'KERTASEMAYA',
    'KRANGKENG',
    'KROYA',
    'LELEA',
    'LOHBENER',
    'LOSARANG',
    'PASEKAN',
    'PATROL',
    'SINDANG',
    'SLIYEG',
    'SUKAGUMIWANG',
    'SUKRA',
    'TERISI',
    'TUKDANA',
    'WIDASARI',
];

interface AdminSpatialMapsProps {
    spatialMaps: SpatialMapItem[];
    initialFilterType: 'ALL' | 'LP2B' | 'LSD';
    kecamatanList?: string[];
    stats: {
        totalMaps: number;
        lp2bCount: number;
        lsdCount: number;
        activeCount: number;
        kecamatanCovered?: number;
        latestYear: number;
    };
}

export default function AdminSpatialMapsIndex({
    spatialMaps,
    initialFilterType,
    kecamatanList,
    stats,
}: AdminSpatialMapsProps) {
    const availableKecamatan =
        kecamatanList && kecamatanList.length > 0
            ? kecamatanList
            : DEFAULT_KECAMATAN_LIST;

    const [filterType, setFilterType] = useState<'ALL' | 'LP2B' | 'LSD'>(
        initialFilterType,
    );
    const [filterYear, setFilterYear] = useState<string>('ALL');
    const [filterKecamatan, setFilterKecamatan] = useState<string>('ALL');
    const [pageSize, setPageSize] = useState<number>(6);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [selectedPreviewMapId, setSelectedPreviewMapId] = useState<
        number | null
    >(() => spatialMaps[0]?.id ?? null);

    const [kecamatanGeoJson, setKecamatanGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [desaGeoJson, setDesaGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [previewLayerGeoJson, setPreviewLayerGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [showDesaBase, setShowDesaBase] = useState<boolean>(false);

    // State for KMZ / KML / GeoJSON file upload & preview before saving
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [convertingFile, setConvertingFile] = useState<boolean>(false);
    const [uploadingChunks, setUploadingChunks] = useState<boolean>(false);
    const [uploadProgressText, setUploadProgressText] = useState<string | null>(
        null,
    );
    const [uploadSuccessMessage, setUploadSuccessMessage] = useState<
        string | null
    >(null);
    const [fileInputKey, setFileInputKey] = useState<number>(0);
    const [conversionError, setConversionError] = useState<string | null>(null);
    const [convertedPreview, setConvertedPreview] = useState<{
        geojson: GeoJsonFeatureCollection;
        feature_count: number;
        total_area_ha: number;
        source_format: 'KMZ' | 'KML' | 'GEOJSON';
        converted_filename: string;
    } | null>(null);
    const [isPreviewingConvertedFile, setIsPreviewingConvertedFile] =
        useState<boolean>(false);

    useEffect(() => {
        setFilterType(initialFilterType);
    }, [initialFilterType]);

    const currentYear = new Date().getFullYear();
    const defaultKec = availableKecamatan[0] ?? 'HAURGEULIS';
    const defaultType = initialFilterType === 'LSD' ? 'LSD' : 'LP2B';

    const form = useForm<{
        type: 'LP2B' | 'LSD';
        year: string;
        kecamatan: string;
        name: string;
        description: string;
        is_active: boolean;
        replace_existing: boolean;
        geojson_file: File | null;
        geojson_payload: string;
        original_filename: string;
        source_format: string;
    }>({
        type: defaultType,
        year: String(currentYear),
        kecamatan: defaultKec,
        name: `Peta ${defaultType} Kec. ${defaultKec} Tahun ${currentYear}`,
        description: '',
        is_active: true,
        replace_existing: true,
        geojson_file: null,
        geojson_payload: '',
        original_filename: '',
        source_format: 'GEOJSON',
    });

    // Load Indramayu Kecamatan & Desa base maps
    useEffect(() => {
        let cancelled = false;

        fetch('/peta/indramayu_kecamatan.json')
            .then((res) => (res.ok ? res.json() : null))
            .then((data: GeoJsonFeatureCollection | null) => {
                if (!cancelled && data) {
                    setKecamatanGeoJson(data);
                }
            })
            .catch(() => {});

        fetch('/peta/indramayu_desa.json')
            .then((res) => (res.ok ? res.json() : null))
            .then((data: GeoJsonFeatureCollection | null) => {
                if (!cancelled && data) {
                    setDesaGeoJson(data);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, []);

    const selectedPreviewMap = useMemo(
        () =>
            spatialMaps.find((m) => m.id === selectedPreviewMapId) ??
            spatialMaps[0] ??
            null,
        [spatialMaps, selectedPreviewMapId],
    );

    // Load selected preview map GeoJSON
    useEffect(() => {
        if (!selectedPreviewMap) {
            setPreviewLayerGeoJson(null);
            return;
        }

        let cancelled = false;
        fetch(selectedPreviewMap.geojson_url)
            .then((res) => (res.ok ? res.json() : null))
            .then((data: GeoJsonFeatureCollection | null) => {
                if (!cancelled && data) {
                    setPreviewLayerGeoJson(data);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [selectedPreviewMap]);

    const availableYears = useMemo(() => {
        const years = new Set<number>(spatialMaps.map((m) => m.year));
        return Array.from(years).sort((a, b) => b - a);
    }, [spatialMaps]);

    const filteredMaps = useMemo(() => {
        return spatialMaps.filter((map) => {
            if (filterType !== 'ALL' && map.type !== filterType) {
                return false;
            }
            if (filterYear !== 'ALL' && String(map.year) !== filterYear) {
                return false;
            }
            if (
                filterKecamatan !== 'ALL' &&
                map.kecamatan?.toUpperCase() !== filterKecamatan.toUpperCase()
            ) {
                return false;
            }
            return true;
        });
    }, [spatialMaps, filterType, filterYear, filterKecamatan]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filterType, filterYear, filterKecamatan, pageSize]);

    const totalPages = Math.max(1, Math.ceil(filteredMaps.length / pageSize));
    const safeCurrentPage = Math.min(currentPage, totalPages);

    const paginatedMaps = useMemo(() => {
        const start = (safeCurrentPage - 1) * pageSize;
        return filteredMaps.slice(start, start + pageSize);
    }, [filteredMaps, safeCurrentPage, pageSize]);

    const startItemIndex =
        filteredMaps.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
    const endItemIndex = Math.min(
        safeCurrentPage * pageSize,
        filteredMaps.length,
    );

    const pageNumbers = useMemo(() => {
        if (totalPages <= 5) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        const pages: (number | string)[] = [];
        pages.push(1);
        if (safeCurrentPage > 3) {
            pages.push('...');
        }
        const start = Math.max(2, safeCurrentPage - 1);
        const end = Math.min(totalPages - 1, safeCurrentPage + 1);
        for (let i = start; i <= end; i++) {
            pages.push(i);
        }
        if (safeCurrentPage < totalPages - 2) {
            pages.push('...');
        }
        pages.push(totalPages);
        return pages;
    }, [totalPages, safeCurrentPage]);

    const handleSpatialFileChange = async (file: File | null) => {
        setConversionError(null);
        setUploadSuccessMessage(null);
        setSelectedFile(file);

        if (!file) {
            form.setData((prev) => ({
                ...prev,
                geojson_file: null,
                geojson_payload: '',
                original_filename: '',
            }));
            setConvertedPreview(null);
            setIsPreviewingConvertedFile(false);
            return;
        }

        setConvertingFile(true);
        try {
            const upperFilename = file.name.toUpperCase();
            let nextType = form.data.type;
            if (upperFilename.includes('LSD')) {
                nextType = 'LSD';
            } else if (upperFilename.includes('LP2B')) {
                nextType = 'LP2B';
            }

            let nextKecamatan = form.data.kecamatan;
            const cleanFilename = upperFilename.replace(/[^A-Z0-9]/g, '');
            for (const kec of availableKecamatan) {
                const cleanKec = kec.toUpperCase().replace(/[^A-Z0-9]/g, '');
                if (
                    upperFilename.includes(kec.toUpperCase()) ||
                    upperFilename.replace(/[_-]/g, ' ').includes(kec.toUpperCase()) ||
                    cleanFilename.includes(cleanKec)
                ) {
                    nextKecamatan = kec;
                    break;
                }
            }

            const result = await convertSpatialFileInBrowser(
                file,
                nextKecamatan,
            );

            if (result.detected_kecamatan) {
                const cleanDetected = result.detected_kecamatan
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '');
                const matchedKec = availableKecamatan.find(
                    (k) =>
                        k === result.detected_kecamatan ||
                        k.toUpperCase().replace(/[^A-Z0-9]/g, '') === cleanDetected,
                );
                if (matchedKec) {
                    nextKecamatan = matchedKec;
                }
            }

            form.setData((prev) => ({
                ...prev,
                type: nextType,
                kecamatan: nextKecamatan,
                name: `Peta ${nextType} Kec. ${nextKecamatan} Tahun ${prev.year}`,
                geojson_file: null,
                geojson_payload: '',
                original_filename: file.name,
                source_format: result.source_format,
            }));

            setConvertedPreview(result);
            setIsPreviewingConvertedFile(true);
        } catch (err) {
            form.setData((prev) => ({
                ...prev,
                geojson_file: null,
                geojson_payload: '',
                original_filename: file.name,
            }));
            setConvertedPreview(null);
            setIsPreviewingConvertedFile(false);
            setConversionError(
                err instanceof Error
                    ? err.message
                    : 'Gagal membaca atau memproses file spasial.',
            );
        } finally {
            setConvertingFile(false);
        }
    };

    const handleUploadSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setConversionError(null);
        setUploadSuccessMessage(null);

        if (!selectedFile || !convertedPreview) {
            setConversionError(
                'Silakan pilih file .kmz, .kml, atau .geojson yang valid terlebih dahulu.',
            );
            return;
        }

        setUploadingChunks(true);
        setUploadProgressText('Menyiapkan file peta untuk diunggah...');

        try {
            const uploadId = `map_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
            const { encoding, chunks } = await encodeFileIntoChunks(
                selectedFile,
                3500,
            );

            for (let i = 0; i < chunks.length; i++) {
                const pct = Math.round(((i + 1) / chunks.length) * 100);
                setUploadProgressText(
                    `Mengunggah file asli ke server... (${pct}% — Bagian ${i + 1}/${chunks.length})`,
                );

                const chunkParams = new URLSearchParams({
                    upload_id: uploadId,
                    chunk_index: String(i),
                    chunk_data: chunks[i],
                });

                const chunkRes = await fetch(
                    `/admin/peta/upload-chunk?${chunkParams.toString()}`,
                    {
                        method: 'GET',
                        credentials: 'same-origin',
                        headers: {
                            Accept: 'application/json',
                        },
                    },
                );

                if (!chunkRes.ok) {
                    const errData = await chunkRes.json().catch(() => null);
                    throw new Error(
                        String(
                            errData?.message ??
                                `Gagal mengirim bagian data ke-${i + 1}.`,
                        ),
                    );
                }
            }

            setUploadProgressText('Menyimpan file peta ke database...');

            const finalParams = new URLSearchParams({
                finalize: '1',
                upload_id: uploadId,
                type: form.data.type,
                year: String(form.data.year),
                kecamatan: form.data.kecamatan,
                name: form.data.name,
                description: form.data.description,
                is_active: form.data.is_active ? '1' : '0',
                replace_existing: form.data.replace_existing ? '1' : '0',
                original_filename: selectedFile.name,
                source_format: convertedPreview.source_format,
                payload_encoding: encoding,
            });

            const finalRes = await fetch(
                `/admin/peta/upload-chunk?${finalParams.toString()}`,
                {
                    method: 'GET',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                    },
                },
            );

            const finalJson = await finalRes.json().catch(() => null);

            if (!finalRes.ok || !finalJson?.ok) {
                throw new Error(
                    String(
                        finalJson?.message ??
                            'Gagal menyimpan peta spasial ke database.',
                    ),
                );
            }

            const extLabel = (
                selectedFile.name.split('.').pop() || 'KMZ'
            ).toUpperCase();
            const savedSummary = `Berhasil! File ${selectedFile.name} (Peta ${form.data.type} Kec. ${form.data.kecamatan} Tahun ${form.data.year} — ${convertedPreview.feature_count} poligon, ±${convertedPreview.total_area_ha.toLocaleString('id-ID')} Ha) berhasil disimpan sesuai format aslinya (.${extLabel}) ke database.`;

            form.setData((prev) => ({
                ...prev,
                description: '',
                geojson_file: null,
                geojson_payload: '',
                original_filename: '',
            }));
            setSelectedFile(null);
            setConvertedPreview(null);
            setIsPreviewingConvertedFile(false);
            setConversionError(null);
            setUploadSuccessMessage(savedSummary);
            setFileInputKey((prev) => prev + 1);

            router.reload({
                only: ['spatialMaps', 'stats'],
            });
        } catch (err) {
            setConversionError(
                err instanceof Error
                    ? err.message
                    : 'Terjadi kesalahan saat menyimpan peta spasial.',
            );
        } finally {
            setUploadingChunks(false);
            setUploadProgressText(null);
        }
    };

    const handleToggleActive = (map: SpatialMapItem) => {
        router.patch(
            toggleSpatialMap(map.id).url,
            {},
            { preserveScroll: true },
        );
    };

    const handleDeleteMap = (map: SpatialMapItem) => {
        if (
            !window.confirm(
                `Apakah Anda yakin ingin menghapus "${map.name}" (Kec. ${map.kecamatan} - Tahun ${map.year})?`,
            )
        ) {
            return;
        }
        router.delete(destroySpatialMap(map.id).url, {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Kelola Peta Spasial LP2B & LSD per Kecamatan" />

            <div className="flex w-full flex-1 flex-col gap-5">
                {/* ==================== SECTION 1: BANNER + 4 KPI CARDS ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <PageBanner
                        title="Kelola Peta Spasial LP2B & LSD"
                        badge={`Pemutakhiran ${stats.latestYear} • ${stats.totalMaps} File`}
                    />

                    {/* 4-Column GovTech Tinted KPI Summary Row */}
                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
                        {/* KPI 1: Total File Kecamatan (Soft Blue) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-blue-200/70 bg-gradient-to-br from-[#EAF4FF] via-[#F3F8FF] to-white p-4 dark:border-blue-500/25 dark:from-blue-950/40 dark:via-blue-950/20 dark:to-slate-900/50">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Total File Kecamatan
                                    </p>
                                    <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                        {stats.totalMaps}
                                    </p>
                                </div>
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-300/40 bg-primary/10 text-primary dark:bg-primary/20">
                                    <Layers className="size-5" strokeWidth={1.75} />
                                </div>
                            </div>
                            <div className="mt-4 space-y-1.5">
                                <div className="h-1.5 overflow-hidden rounded-full bg-blue-200/60 dark:bg-blue-900/50">
                                    <div
                                        className="h-full rounded-full bg-primary transition-all"
                                        style={{
                                            width: `${stats.totalMaps > 0 ? Math.round((stats.activeCount / stats.totalMaps) * 100) : 0}%`,
                                        }}
                                    />
                                </div>
                                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    <strong className="text-[#0F172A] dark:text-white">
                                        {stats.activeCount}
                                    </strong>{' '}
                                    file aktif di portal publik
                                </p>
                            </div>
                        </div>

                        {/* KPI 2: File LP2B Kecamatan (Cyan) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-cyan-200/70 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] p-4 dark:border-cyan-500/25 dark:from-cyan-950/45 dark:via-cyan-950/25 dark:to-slate-900/50">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        File LP2B Kecamatan
                                    </p>
                                    <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                        {stats.lp2bCount}
                                    </p>
                                </div>
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300">
                                    <Sprout className="size-5" strokeWidth={1.75} />
                                </div>
                            </div>
                            <div className="mt-4 space-y-1.5">
                                <div className="h-1.5 overflow-hidden rounded-full bg-cyan-200/60 dark:bg-cyan-900/50">
                                    <div
                                        className="h-full rounded-full bg-[#0E8A9E] transition-all"
                                        style={{
                                            width: `${stats.totalMaps > 0 ? Math.round((stats.lp2bCount / stats.totalMaps) * 100) : 0}%`,
                                        }}
                                    />
                                </div>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    Lahan Pertanian Pangan Berkelanjutan
                                </p>
                            </div>
                        </div>

                        {/* KPI 3: File LSD Kecamatan (Amber) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-4 dark:border-amber-500/25 dark:from-amber-950/40 dark:via-amber-950/20 dark:to-slate-900/50">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        File LSD Kecamatan
                                    </p>
                                    <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                        {stats.lsdCount}
                                    </p>
                                </div>
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300">
                                    <MapPinned className="size-5" strokeWidth={1.75} />
                                </div>
                            </div>
                            <div className="mt-4 space-y-1.5">
                                <div className="h-1.5 overflow-hidden rounded-full bg-amber-200/60 dark:bg-amber-900/50">
                                    <div
                                        className="h-full rounded-full bg-[#A16207] transition-all dark:bg-amber-400"
                                        style={{
                                            width: `${stats.totalMaps > 0 ? Math.round((stats.lsdCount / stats.totalMaps) * 100) : 0}%`,
                                        }}
                                    />
                                </div>
                                <p className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    Lahan Sawah yang Dilindungi
                                </p>
                            </div>
                        </div>

                        {/* KPI 4: Cakupan Kecamatan (Emerald) */}
                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/75 bg-gradient-to-br from-[#ECFDF5] via-[#F3FDF8] to-white p-4 dark:border-emerald-500/25 dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-slate-900/50">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        Cakupan Kecamatan
                                    </p>
                                    <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-white">
                                        {stats.kecamatanCovered ?? 0}
                                        <span className="ml-1 text-sm font-semibold text-slate-500">
                                            / 31 Kec
                                        </span>
                                    </p>
                                </div>
                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                    <MapPin className="size-5" strokeWidth={1.75} />
                                </div>
                            </div>
                            <div className="mt-4 space-y-1.5">
                                <div className="h-1.5 overflow-hidden rounded-full bg-emerald-200/60 dark:bg-emerald-900/50">
                                    <div
                                        className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-400"
                                        style={{
                                            width: `${Math.min(100, Math.round(((stats.kecamatanCovered ?? 0) / 31) * 100))}%`,
                                        }}
                                    />
                                </div>
                                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    {Math.min(
                                        100,
                                        Math.round(
                                            ((stats.kecamatanCovered ?? 0) /
                                                31) *
                                                100,
                                        ),
                                    )}
                                    % wilayah Kab. Indramayu terpetakan
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ==================== SECTION 2: PRATINJAU PETA INTERAKTIF ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="size-2 shrink-0 rounded-full bg-primary" />
                                <h2 className="text-base font-bold text-[#1E293B] dark:text-foreground">
                                    Pratinjau Peta Spasial Kecamatan
                                </h2>
                                {isPreviewingConvertedFile &&
                                    convertedPreview && (
                                        <Badge
                                            variant="info"
                                            className="gap-1"
                                        >
                                            <RefreshCw className="size-3" />
                                            Pratinjau File Baru{' '}
                                            {convertedPreview.source_format}
                                        </Badge>
                                    )}
                            </div>
                            <p className="truncate pl-4.5 text-xs text-slate-500 dark:text-muted-foreground">
                                {isPreviewingConvertedFile && convertedPreview
                                    ? `File ${convertedPreview.source_format}: ${form.data.name} — Kec. ${form.data.kecamatan} (${convertedPreview.feature_count} poligon, ±${convertedPreview.total_area_ha.toLocaleString('id-ID')} Ha)`
                                    : selectedPreviewMap
                                      ? `Menampilkan: ${selectedPreviewMap.name} — Kec. ${selectedPreviewMap.kecamatan} (${selectedPreviewMap.feature_count} poligon)`
                                      : 'Menampilkan batas administrasi Kecamatan dan Desa Kabupaten Indramayu'}
                            </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {convertedPreview && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        isPreviewingConvertedFile
                                            ? 'default'
                                            : 'outline'
                                    }
                                    onClick={() =>
                                        setIsPreviewingConvertedFile(
                                            (prev) => !prev,
                                        )
                                    }
                                >
                                    <Eye className="size-3.5" />
                                    {isPreviewingConvertedFile
                                        ? 'Pratinjau File Baru'
                                        : 'Lihat File Baru'}
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                variant={showDesaBase ? 'default' : 'outline'}
                                onClick={() =>
                                    setShowDesaBase((prev) => !prev)
                                }
                            >
                                Batas Desa:{' '}
                                {showDesaBase ? 'Aktif' : 'Nonaktif'}
                            </Button>
                        </div>
                    </div>

                    <div className="p-4">
                        <InteractiveGisMap
                            kecamatanGeoJson={kecamatanGeoJson}
                            desaGeoJson={desaGeoJson}
                            lp2bGeoJson={
                                isPreviewingConvertedFile && convertedPreview
                                    ? form.data.type === 'LP2B'
                                        ? convertedPreview.geojson
                                        : null
                                    : selectedPreviewMap?.type === 'LP2B'
                                      ? previewLayerGeoJson
                                      : null
                            }
                            lsdGeoJson={
                                isPreviewingConvertedFile && convertedPreview
                                    ? form.data.type === 'LSD'
                                        ? convertedPreview.geojson
                                        : null
                                    : selectedPreviewMap?.type === 'LSD'
                                      ? previewLayerGeoJson
                                      : null
                            }
                            showLp2b={
                                isPreviewingConvertedFile && convertedPreview
                                    ? form.data.type === 'LP2B'
                                    : selectedPreviewMap?.type === 'LP2B'
                            }
                            showLsd={
                                isPreviewingConvertedFile && convertedPreview
                                    ? form.data.type === 'LSD'
                                    : selectedPreviewMap?.type === 'LSD'
                            }
                            showKecamatan={true}
                            showDesa={showDesaBase}
                            selectedKecamatan={
                                isPreviewingConvertedFile && convertedPreview
                                    ? form.data.kecamatan
                                    : (selectedPreviewMap?.kecamatan ?? 'ALL')
                            }
                            checkedCoordinate={null}
                            initialView="indramayu"
                            heightClassName="h-[520px] lg:h-[600px]"
                        />
                    </div>
                </section>

                {/* ==================== SECTION 3: FORM UNGGAH PETA ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2.5">
                                <span className="size-2 shrink-0 rounded-full bg-primary" />
                                <h2 className="text-base font-bold text-[#1E293B] dark:text-foreground">
                                    Unggah File Peta Spasial per Kecamatan
                                </h2>
                            </div>
                            <p className="pl-4.5 text-xs text-slate-500 dark:text-muted-foreground">
                                Mendukung format asli{' '}
                                <strong className="text-slate-700 dark:text-slate-300">
                                    .kmz
                                </strong>
                                ,{' '}
                                <strong className="text-slate-700 dark:text-slate-300">
                                    .kml
                                </strong>
                                , dan{' '}
                                <strong className="text-slate-700 dark:text-slate-300">
                                    .geojson
                                </strong>{' '}
                                dengan pembacaan poligon otomatis.
                            </p>
                        </div>
                        <Badge variant="default" className="w-fit font-mono">
                            .KMZ · .KML · .GEOJSON
                        </Badge>
                    </div>

                    <form
                        onSubmit={handleUploadSubmit}
                        className="space-y-5 p-5"
                    >
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="map-type"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    Kategori Peta
                                </Label>
                                <Select
                                    value={form.data.type}
                                    onValueChange={(val: 'LP2B' | 'LSD') => {
                                        form.setData('type', val);
                                        form.setData(
                                            'name',
                                            `Peta ${val} Kec. ${form.data.kecamatan} Tahun ${form.data.year}`,
                                        );
                                    }}
                                >
                                    <SelectTrigger
                                        id="map-type"
                                        className="h-10 rounded-xl border-slate-200"
                                    >
                                        <SelectValue placeholder="Pilih kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="LP2B">
                                            LP2B (Lahan Pangan)
                                        </SelectItem>
                                        <SelectItem value="LSD">
                                            LSD (Lahan Sawah Dilindungi)
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.type} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="map-year"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    Tahun Pemutakhiran
                                </Label>
                                <Input
                                    id="map-year"
                                    type="number"
                                    min={2000}
                                    max={2100}
                                    value={form.data.year}
                                    onChange={(e) => {
                                        const yr = e.target.value;
                                        form.setData('year', yr);
                                        form.setData(
                                            'name',
                                            `Peta ${form.data.type} Kec. ${form.data.kecamatan} Tahun ${yr}`,
                                        );
                                    }}
                                    className="font-mono"
                                    required
                                />
                                <InputError message={form.errors.year} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="map-kecamatan"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    Wilayah Kecamatan
                                </Label>
                                <Select
                                    value={form.data.kecamatan}
                                    onValueChange={(kec: string) => {
                                        form.setData('kecamatan', kec);
                                        form.setData(
                                            'name',
                                            `Peta ${form.data.type} Kec. ${kec} Tahun ${form.data.year}`,
                                        );
                                    }}
                                >
                                    <SelectTrigger
                                        id="map-kecamatan"
                                        className="h-10 rounded-xl border-slate-200"
                                    >
                                        <SelectValue placeholder="Pilih Kecamatan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableKecamatan.map((kec) => (
                                            <SelectItem key={kec} value={kec}>
                                                Kecamatan {kec}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.kecamatan} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="map-name"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    Nama Dokumen Peta
                                </Label>
                                <Input
                                    id="map-name"
                                    type="text"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    placeholder="Contoh: Peta LP2B Kec. HAURGEULIS Tahun 2026"
                                    required
                                />
                                <InputError message={form.errors.name} />
                            </div>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="map-description"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    Deskripsi / Keterangan SK Penetapan
                                </Label>
                                <Input
                                    id="map-description"
                                    type="text"
                                    value={form.data.description}
                                    onChange={(e) =>
                                        form.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Pemutakhiran data poligon sawah Kec. Haurgeulis"
                                />
                                <InputError message={form.errors.description} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="geojson-file"
                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                                >
                                    File Peta (.kmz / .kml / .geojson / .json)
                                </Label>
                                <Input
                                    key={fileInputKey}
                                    id="geojson-file"
                                    type="file"
                                    accept=".kmz,.kml,.geojson,.json,application/vnd.google-earth.kmz,application/vnd.google-earth.kml+xml,application/json,application/geo+json,application/zip"
                                    onChange={(e) => {
                                        const file =
                                            e.target.files?.[0] ?? null;
                                        void handleSpatialFileChange(file);
                                    }}
                                    className="cursor-pointer py-1.5 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF4FF] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-primary"
                                />
                                {convertingFile && (
                                    <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EAF4FF]/60 px-3 py-2 text-xs font-medium text-primary">
                                        <Spinner className="size-3.5" />
                                        <span>
                                            Membaca file &amp; menganalisis
                                            poligon lahan...
                                        </span>
                                    </div>
                                )}
                                {!convertingFile && convertedPreview && (
                                    <div className="flex flex-col justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 sm:flex-row sm:items-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Badge
                                                    variant="success"
                                                    className="text-[10px]"
                                                >
                                                    FORMAT:{' '}
                                                    {
                                                        convertedPreview.source_format
                                                    }
                                                </Badge>
                                                <span className="font-mono text-xs font-bold text-[#0F172A] dark:text-white">
                                                    {
                                                        convertedPreview.feature_count
                                                    }{' '}
                                                    Poligon
                                                </span>
                                                <span className="font-mono text-xs text-slate-500">
                                                    (±
                                                    {convertedPreview.total_area_ha.toLocaleString(
                                                        'id-ID',
                                                    )}{' '}
                                                    Ha)
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                                File{' '}
                                                <strong>
                                                    {selectedFile?.name}
                                                </strong>{' '}
                                                siap disimpan sebagai layer{' '}
                                                <strong>
                                                    {form.data.type}
                                                </strong>{' '}
                                                Kec.{' '}
                                                <strong>
                                                    {form.data.kecamatan}
                                                </strong>
                                                .
                                            </p>
                                        </div>
                                    </div>
                                )}
                                {uploadingChunks && uploadProgressText && (
                                    <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EAF4FF]/60 px-3 py-2 text-xs font-medium text-primary">
                                        <Spinner className="size-3.5" />
                                        <span>{uploadProgressText}</span>
                                    </div>
                                )}
                                {uploadSuccessMessage && (
                                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                                        <span>{uploadSuccessMessage}</span>
                                    </div>
                                )}
                                {conversionError && (
                                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                                        {conversionError}
                                    </div>
                                )}
                                <InputError
                                    message={
                                        form.errors.geojson_file ||
                                        form.errors.geojson_payload
                                    }
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:flex-row lg:items-center dark:border-border dark:bg-secondary/40">
                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-6">
                                <div className="flex items-center space-x-2.5">
                                    <Checkbox
                                        id="is_active"
                                        checked={form.data.is_active}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                'is_active',
                                                checked === true,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="is_active"
                                        className="cursor-pointer text-xs leading-snug font-medium text-[#1E293B] dark:text-foreground"
                                    >
                                        Aktifkan pada peta publik &amp; cek
                                        koordinat
                                    </Label>
                                </div>

                                <div className="flex items-center space-x-2.5">
                                    <Checkbox
                                        id="replace_existing"
                                        checked={form.data.replace_existing}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                'replace_existing',
                                                checked === true,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="replace_existing"
                                        className="cursor-pointer text-xs leading-snug font-normal text-slate-600 dark:text-muted-foreground"
                                    >
                                        Nonaktifkan otomatis versi lama
                                        (Kecamatan &amp; Tahun sama)
                                    </Label>
                                </div>
                            </div>

                            <Button
                                type="submit"
                                className="shrink-0"
                                disabled={
                                    form.processing ||
                                    convertingFile ||
                                    uploadingChunks
                                }
                            >
                                {form.processing || uploadingChunks ? (
                                    <Spinner className="mr-1.5" />
                                ) : (
                                    <FolderUp className="size-4" />
                                )}
                                {uploadingChunks
                                    ? 'Menyimpan ke Database...'
                                    : `Unggah & Simpan ${selectedFile ? '.' + (selectedFile.name.split('.').pop() || 'KMZ').toUpperCase() : 'File Peta'}`}
                            </Button>
                        </div>
                    </form>
                </section>

                {/* ==================== SECTION 4: DAFTAR FILE PETA PER KECAMATAN ==================== */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                    {/* Header */}
                    <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-5 py-4 xl:flex-row xl:items-center dark:border-border">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="size-2 shrink-0 rounded-full bg-primary" />
                                <h2 className="text-base font-bold text-[#1E293B] dark:text-foreground">
                                    Daftar File Peta LP2B &amp; LSD per
                                    Kecamatan
                                </h2>
                                <span className="inline-flex items-center rounded-full border border-blue-200 bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-bold text-primary dark:border-primary/30 dark:bg-primary/15">
                                    {filteredMaps.length} File
                                </span>
                            </div>
                            <p className="pl-4.5 text-xs text-slate-500 dark:text-muted-foreground">
                                Kelola file peta spasial per kecamatan beserta
                                status penayangannya pada portal publik.
                            </p>
                        </div>

                        {/* Clean Filter Toolbar */}
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-border dark:bg-secondary">
                                {(['ALL', 'LP2B', 'LSD'] as const).map(
                                    (tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setFilterType(tab)}
                                            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                                filterType === tab
                                                    ? 'bg-white text-primary shadow-xs dark:bg-card'
                                                    : 'text-slate-600 hover:text-[#1E293B] dark:text-muted-foreground dark:hover:text-foreground'
                                            }`}
                                        >
                                            {tab === 'ALL' ? 'Semua' : tab}
                                        </button>
                                    ),
                                )}
                            </div>

                            <Select
                                value={filterKecamatan}
                                onValueChange={setFilterKecamatan}
                            >
                                <SelectTrigger className="h-9 w-[185px] rounded-xl border-slate-200 text-xs">
                                    <Filter className="mr-1.5 size-3.5 text-slate-400" />
                                    <SelectValue placeholder="Semua Kecamatan" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">
                                        Semua Kecamatan
                                    </SelectItem>
                                    {availableKecamatan.map((kec) => (
                                        <SelectItem key={kec} value={kec}>
                                            Kec. {kec}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select
                                value={filterYear}
                                onValueChange={setFilterYear}
                            >
                                <SelectTrigger className="h-9 w-[135px] rounded-xl border-slate-200 text-xs">
                                    <Calendar className="mr-1.5 size-3.5 text-slate-400" />
                                    <SelectValue placeholder="Semua Tahun" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL">
                                        Semua Tahun
                                    </SelectItem>
                                    {availableYears.map((yr) => (
                                        <SelectItem key={yr} value={String(yr)}>
                                            Tahun {yr}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Repository Table / Empty State */}
                    {filteredMaps.length === 0 ? (
                        <div className="p-6">
                            <EmptyState
                                icon={FileCode2}
                                title="Belum Ada File Peta pada Filter Ini"
                                description="Silakan unggah file peta LP2B atau LSD untuk Kecamatan terkait menggunakan formulir di atas."
                            />
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:border-border dark:bg-secondary/50 dark:text-muted-foreground">
                                            <th className="py-3 pr-3 pl-5">
                                                Dokumen &amp; Kecamatan
                                            </th>
                                            <th className="px-3 py-3">
                                                Kategori &amp; Tahun
                                            </th>
                                            <th className="px-3 py-3">
                                                Statistik Spasial
                                            </th>
                                            <th className="px-3 py-3">
                                                Status Publik
                                            </th>
                                            <th className="py-3 pr-5 pl-3 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/80 dark:divide-border">
                                        {paginatedMaps.map((map) => {
                                            const isSelected =
                                                selectedPreviewMap?.id ===
                                                map.id;

                                            return (
                                                <tr
                                                    key={map.id}
                                                    className={`transition-colors ${
                                                        isSelected
                                                            ? 'bg-[#EAF4FF]/55 dark:bg-primary/10'
                                                            : 'hover:bg-slate-50/80 dark:hover:bg-secondary/30'
                                                    }`}
                                                >
                                                    {/* Dokumen & Kecamatan */}
                                                    <td className="py-3.5 pr-3 pl-5 align-middle">
                                                        <div className="flex items-start gap-3">
                                                            <div
                                                                className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border ${
                                                                    map.type ===
                                                                    'LP2B'
                                                                        ? 'border-cyan-200 bg-[#E2F7FC] text-[#0E8A9E] dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300'
                                                                        : 'border-amber-200 bg-[#FEF6D8] text-[#A16207] dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                                                                }`}
                                                            >
                                                                {map.type ===
                                                                'LP2B' ? (
                                                                    <Sprout
                                                                        className="size-4"
                                                                        strokeWidth={
                                                                            1.75
                                                                        }
                                                                    />
                                                                ) : (
                                                                    <MapPinned
                                                                        className="size-4"
                                                                        strokeWidth={
                                                                            1.75
                                                                        }
                                                                    />
                                                                )}
                                                            </div>
                                                            <div className="min-w-0 max-w-[340px]">
                                                                <p className="truncate text-sm font-bold text-[#0F172A] dark:text-foreground">
                                                                    {map.name}
                                                                </p>
                                                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-muted-foreground">
                                                                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                                                                        <MapPin className="size-3 text-primary" />
                                                                        Kec.{' '}
                                                                        {
                                                                            map.kecamatan
                                                                        }
                                                                    </span>
                                                                    {map.original_filename && (
                                                                        <>
                                                                            <span className="text-slate-300">
                                                                                •
                                                                            </span>
                                                                            <span className="truncate font-mono text-[11px]">
                                                                                {
                                                                                    map.original_filename
                                                                                }
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                </div>
                                                                {map.description && (
                                                                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                                                        {
                                                                            map.description
                                                                        }
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Kategori & Tahun */}
                                                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                                                        <div className="flex flex-col gap-1.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <Badge
                                                                    variant={
                                                                        map.type ===
                                                                        'LP2B'
                                                                            ? 'info'
                                                                            : 'warning'
                                                                    }
                                                                    className="text-[11px]"
                                                                >
                                                                    {map.type}
                                                                </Badge>
                                                                <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 uppercase dark:border-border dark:bg-secondary dark:text-slate-300">
                                                                    .
                                                                    {map.file_extension ||
                                                                        'KMZ'}
                                                                </span>
                                                            </div>
                                                            <span className="font-mono text-xs font-semibold text-slate-600 dark:text-muted-foreground">
                                                                Tahun {map.year}
                                                            </span>
                                                        </div>
                                                    </td>

                                                    {/* Statistik Spasial */}
                                                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                                                        <div className="space-y-0.5">
                                                            <p className="font-mono text-xs font-bold text-[#0F172A] dark:text-foreground">
                                                                {map.feature_count.toLocaleString(
                                                                    'id-ID',
                                                                )}{' '}
                                                                <span className="font-sans font-normal text-slate-500">
                                                                    poligon
                                                                </span>
                                                            </p>
                                                            <p className="font-mono text-xs text-slate-600 dark:text-muted-foreground">
                                                                {map.total_area_ha?.toLocaleString(
                                                                    'id-ID',
                                                                ) ?? '-'}{' '}
                                                                Ha
                                                            </p>
                                                        </div>
                                                    </td>

                                                    {/* Status Publik */}
                                                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                                                        <div className="space-y-1">
                                                            {map.is_active ? (
                                                                <Badge
                                                                    variant="success"
                                                                    className="gap-1.5 text-[11px]"
                                                                >
                                                                    <span className="size-1.5 rounded-full bg-emerald-600" />
                                                                    Aktif
                                                                </Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="gap-1.5 text-[11px]"
                                                                >
                                                                    <span className="size-1.5 rounded-full bg-slate-400" />
                                                                    Arsip
                                                                </Badge>
                                                            )}
                                                            {map.updated_at && (
                                                                <p className="font-mono text-[10px] text-slate-400">
                                                                    {
                                                                        map.updated_at
                                                                    }
                                                                </p>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Aksi */}
                                                    <td className="py-3.5 pr-5 pl-3 align-middle whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant={
                                                                    isSelected
                                                                        ? 'default'
                                                                        : 'outline'
                                                                }
                                                                className="h-8 rounded-lg px-2.5 text-xs"
                                                                onClick={() =>
                                                                    setSelectedPreviewMapId(
                                                                        map.id,
                                                                    )
                                                                }
                                                            >
                                                                <Eye className="size-3.5" />
                                                                Pratinjau
                                                            </Button>

                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="outline"
                                                                className="size-8 rounded-lg"
                                                                title={
                                                                    map.is_active
                                                                        ? 'Nonaktifkan dari publik'
                                                                        : 'Aktifkan di publik'
                                                                }
                                                                onClick={() =>
                                                                    handleToggleActive(
                                                                        map,
                                                                    )
                                                                }
                                                            >
                                                                <Power
                                                                    className={`size-3.5 ${map.is_active ? 'text-emerald-600' : 'text-slate-400'}`}
                                                                />
                                                            </Button>

                                                            {map.download_url && (
                                                                <Button
                                                                    type="button"
                                                                    size="icon"
                                                                    variant="outline"
                                                                    className="size-8 rounded-lg"
                                                                    title={`Unduh file asli (.${map.file_extension || 'KMZ'})`}
                                                                    asChild
                                                                >
                                                                    <a
                                                                        href={
                                                                            map.download_url
                                                                        }
                                                                        download
                                                                    >
                                                                        <Download className="size-3.5 text-primary" />
                                                                    </a>
                                                                </Button>
                                                            )}

                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="outline"
                                                                className="size-8 rounded-lg"
                                                                title="Buka GeoJSON"
                                                                asChild
                                                            >
                                                                <a
                                                                    href={
                                                                        map.geojson_url
                                                                    }
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                >
                                                                    <FileCode2 className="size-3.5 text-slate-600 dark:text-slate-300" />
                                                                </a>
                                                            </Button>

                                                            <Button
                                                                type="button"
                                                                size="icon"
                                                                variant="outline"
                                                                className="size-8 rounded-lg border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-rose-500/30 dark:hover:bg-rose-500/15"
                                                                title="Hapus file peta"
                                                                onClick={() =>
                                                                    handleDeleteMap(
                                                                        map,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </Button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination Controls */}
                            <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-200 bg-slate-50/50 px-5 py-3.5 sm:flex-row dark:border-border dark:bg-secondary/30">
                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-muted-foreground">
                                    <span>
                                        Menampilkan{' '}
                                        <strong className="font-mono text-[#0F172A] dark:text-foreground">
                                            {startItemIndex}
                                        </strong>{' '}
                                        –{' '}
                                        <strong className="font-mono text-[#0F172A] dark:text-foreground">
                                            {endItemIndex}
                                        </strong>{' '}
                                        dari{' '}
                                        <strong className="font-mono text-[#0F172A] dark:text-foreground">
                                            {filteredMaps.length}
                                        </strong>{' '}
                                        file
                                    </span>
                                    <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 dark:border-border">
                                        <span>Per halaman:</span>
                                        <Select
                                            value={String(pageSize)}
                                            onValueChange={(val) =>
                                                setPageSize(Number(val))
                                            }
                                        >
                                            <SelectTrigger className="h-8 w-[70px] rounded-lg border-slate-200 bg-white font-mono text-xs dark:bg-card">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="6">
                                                    6
                                                </SelectItem>
                                                <SelectItem value="12">
                                                    12
                                                </SelectItem>
                                                <SelectItem value="24">
                                                    24
                                                </SelectItem>
                                                <SelectItem value="48">
                                                    48
                                                </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {totalPages > 1 && (
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="size-8 rounded-lg p-0"
                                            disabled={safeCurrentPage <= 1}
                                            onClick={() => setCurrentPage(1)}
                                            title="Halaman Pertama"
                                        >
                                            <ChevronsLeft className="size-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="size-8 rounded-lg p-0"
                                            disabled={safeCurrentPage <= 1}
                                            onClick={() =>
                                                setCurrentPage((p) =>
                                                    Math.max(1, p - 1),
                                                )
                                            }
                                            title="Halaman Sebelumnya"
                                        >
                                            <ChevronLeft className="size-4" />
                                        </Button>

                                        <div className="flex items-center gap-1 px-1">
                                            {pageNumbers.map((p, idx) =>
                                                p === '...' ? (
                                                    <span
                                                        key={`dots-${idx}`}
                                                        className="px-1 text-xs text-slate-400"
                                                    >
                                                        ...
                                                    </span>
                                                ) : (
                                                    <Button
                                                        key={p}
                                                        type="button"
                                                        variant={
                                                            safeCurrentPage ===
                                                            p
                                                                ? 'default'
                                                                : 'outline'
                                                        }
                                                        size="sm"
                                                        className="size-8 rounded-lg p-0 font-mono text-xs"
                                                        onClick={() =>
                                                            setCurrentPage(
                                                                Number(p),
                                                            )
                                                        }
                                                    >
                                                        {p}
                                                    </Button>
                                                ),
                                            )}
                                        </div>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="size-8 rounded-lg p-0"
                                            disabled={
                                                safeCurrentPage >= totalPages
                                            }
                                            onClick={() =>
                                                setCurrentPage((p) =>
                                                    Math.min(totalPages, p + 1),
                                                )
                                            }
                                            title="Halaman Berikutnya"
                                        >
                                            <ChevronRight className="size-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="size-8 rounded-lg p-0"
                                            disabled={
                                                safeCurrentPage >= totalPages
                                            }
                                            onClick={() =>
                                                setCurrentPage(totalPages)
                                            }
                                            title="Halaman Terakhir"
                                        >
                                            <ChevronsRight className="size-4" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </div>
        </>
    );
}

AdminSpatialMapsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kelola Peta LP2B & LSD',
            href: spatialMapsIndex(),
        },
    ],
};
