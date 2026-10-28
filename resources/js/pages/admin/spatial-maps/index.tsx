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
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import InteractiveGisMap from '@/components/interactive-gis-map';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
    encodeGeoJsonIntoChunks,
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

    // State for KMZ / KML / GeoJSON instant conversion & preview before saving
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
                    : 'Gagal mengonversi atau membaca file spasial.',
            );
        } finally {
            setConvertingFile(false);
        }
    };

    const handleDownloadConvertedGeoJson = () => {
        if (!convertedPreview) {
            return;
        }

        const jsonStr = JSON.stringify(convertedPreview.geojson, null, 2);
        const blob = new Blob([jsonStr], {
            type: 'application/geo+json;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download =
            convertedPreview.converted_filename || 'hasil_konversi.geojson';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
    };

    const handleUploadSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setConversionError(null);
        setUploadSuccessMessage(null);

        if (!convertedPreview) {
            setConversionError(
                'Silakan pilih file .kmz, .kml, atau .geojson yang valid terlebih dahulu.',
            );
            return;
        }

        setUploadingChunks(true);
        setUploadProgressText('Menyiapkan & mengompresi poligon GeoJSON...');

        try {
            const uploadId = `kmz_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
            const { encoding, chunks } = await encodeGeoJsonIntoChunks(
                convertedPreview.geojson,
                3500,
            );

            for (let i = 0; i < chunks.length; i++) {
                const pct = Math.round(((i + 1) / chunks.length) * 100);
                setUploadProgressText(
                    `Mengunggah data peta ke server... (${pct}% — Bagian ${i + 1}/${chunks.length})`,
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

            setUploadProgressText('Menyimpan peta ke database...');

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
                original_filename:
                    form.data.original_filename ||
                    convertedPreview.converted_filename,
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

            const savedSummary = `Berhasil! Peta ${form.data.type} Kec. ${form.data.kecamatan} Tahun ${form.data.year} (${convertedPreview.feature_count} poligon, ±${convertedPreview.total_area_ha.toLocaleString('id-ID')} Ha) berhasil dikonversi dari ${convertedPreview.source_format} ke GeoJSON dan disimpan ke database.`;

            form.setData((prev) => ({
                ...prev,
                description: '',
                geojson_file: null,
                geojson_payload: '',
                original_filename: '',
            }));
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

            <div className="flex w-full flex-1 flex-col gap-8 p-6 md:p-8">
                {/* Page Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-center">
                    <Heading
                        title="Manajemen Peta Spasial LP2B & LSD per Kecamatan (KMZ / GeoJSON)"
                        description="Kelola dan unggah file KMZ, KML, atau GeoJSON Lahan Pertanian Pangan Berkelanjutan (LP2B) dan Lahan Sawah yang Dilindungi (LSD) per Kecamatan. File KMZ/KML otomatis dikonversi menjadi GeoJSON."
                    />
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="success" className="gap-1.5">
                            <Sprout className="size-3.5" />
                            LP2B: {stats.lp2bCount} File Kecamatan
                        </Badge>
                        <Badge variant="default" className="gap-1.5">
                            <MapPinned className="size-3.5" />
                            LSD: {stats.lsdCount} File Kecamatan
                        </Badge>
                        <Badge variant="info" className="gap-1">
                            <RefreshCw className="size-3" />
                            Auto Konversi KMZ → GeoJSON
                        </Badge>
                        <Badge variant="outline" className="font-mono">
                            Pemutakhiran {stats.latestYear}
                        </Badge>
                    </div>
                </div>

                {/* 4-Column KPI Summary Row */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardDescription className="text-xs font-medium tracking-wider uppercase">
                                    Total File Kecamatan
                                </CardDescription>
                                <div className="flex size-8 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                    <Layers className="size-4" />
                                </div>
                            </div>
                            <CardTitle className="mt-2 font-mono text-2xl">
                                {stats.totalMaps}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-muted-foreground">
                                {stats.activeCount} file kecamatan aktif di
                                publik
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardDescription className="text-xs font-medium tracking-wider uppercase">
                                    File LP2B Kecamatan
                                </CardDescription>
                                <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#34A853]/10 text-[#34A853]">
                                    <Sprout className="size-4" />
                                </div>
                            </div>
                            <CardTitle className="mt-2 font-mono text-2xl">
                                {stats.lp2bCount}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-muted-foreground">
                                Lahan Pertanian Pangan Berkelanjutan
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardDescription className="text-xs font-medium tracking-wider uppercase">
                                    File LSD Kecamatan
                                </CardDescription>
                                <div className="flex size-8 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                    <MapPinned className="size-4" />
                                </div>
                            </div>
                            <CardTitle className="mt-2 font-mono text-2xl">
                                {stats.lsdCount}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-muted-foreground">
                                Lahan Sawah yang Dilindungi per Kecamatan
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardDescription className="text-xs font-medium tracking-wider uppercase">
                                    Cakupan Kecamatan
                                </CardDescription>
                                <div className="flex size-8 items-center justify-center rounded-[8px] bg-[#00BCD4]/10 text-[#00BCD4]">
                                    <MapPin className="size-4" />
                                </div>
                            </div>
                            <CardTitle className="mt-2 font-mono text-2xl">
                                {stats.kecamatanCovered ?? 0} / 31 Kec
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="font-mono text-[11px] text-muted-foreground">
                                /peta/indramayu_kecamatan.json
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Full 1-Column Live Interactive Preview of Base Maps & Selected Kecamatan LP2B/LSD Map */}
                <Card className="w-full overflow-hidden">
                    <CardHeader className="border-b border-border pb-3">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <CardTitle className="text-base">
                                        Pratinjau Peta Kecamatan & Peta Dasar
                                        Indramayu
                                    </CardTitle>
                                    {isPreviewingConvertedFile &&
                                        convertedPreview && (
                                            <Badge
                                                variant="info"
                                                className="gap-1"
                                            >
                                                <RefreshCw className="size-3" />
                                                Pratinjau Hasil Konversi{' '}
                                                {
                                                    convertedPreview.source_format
                                                }{' '}
                                                (Belum Disimpan)
                                            </Badge>
                                        )}
                                </div>
                                <CardDescription className="text-xs">
                                    {isPreviewingConvertedFile &&
                                    convertedPreview
                                        ? `Menampilkan pratinjau file ${convertedPreview.source_format} yang dikonversi ke GeoJSON: ${form.data.name} — Kec. ${form.data.kecamatan} (${convertedPreview.feature_count} poligon, ±${convertedPreview.total_area_ha.toLocaleString('id-ID')} Ha)`
                                        : selectedPreviewMap
                                          ? `Menampilkan: ${selectedPreviewMap.name} — Kec. ${selectedPreviewMap.kecamatan} (${selectedPreviewMap.feature_count} poligon)`
                                          : 'Menampilkan batas administrasi Kecamatan dan Desa Kabupaten Indramayu'}
                                </CardDescription>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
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
                                        className="h-8 text-xs"
                                    >
                                        <Eye className="size-3.5" />
                                        {isPreviewingConvertedFile
                                            ? 'Sedang Menampilkan File Baru'
                                            : 'Tampilkan Pratinjau File Baru'}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        showDesaBase ? 'default' : 'outline'
                                    }
                                    onClick={() =>
                                        setShowDesaBase((prev) => !prev)
                                    }
                                    className="h-8 text-xs"
                                >
                                    Batas Desa:{' '}
                                    {showDesaBase ? 'Aktif' : 'Nonaktif'}
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-3">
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
                            heightClassName="h-[560px] lg:h-[660px]"
                        />
                    </CardContent>
                </Card>

                {/* Upload & Convert KMZ / KML / GeoJSON per Kecamatan Card (Full 1-Column) */}
                <Card className="w-full">
                    <CardHeader className="border-b border-border pb-4">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="flex items-center gap-2.5">
                                <div className="flex size-9 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                    <FolderUp className="size-5" />
                                </div>
                                <div>
                                    <CardTitle className="text-base">
                                        Konversi KMZ & Unggah Peta Spasial per
                                        Kecamatan (LP2B / LSD)
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Unggah langsung file{' '}
                                        <strong className="text-foreground">
                                            .kmz
                                        </strong>
                                        ,{' '}
                                        <strong className="text-foreground">
                                            .kml
                                        </strong>
                                        , atau{' '}
                                        <strong className="text-foreground">
                                            .geojson
                                        </strong>
                                        . Sistem akan otomatis mengonversi file
                                        KMZ/KML menjadi GeoJSON standar,
                                        menampilkan pratinjau di peta atas, dan
                                        menyimpannya.
                                    </CardDescription>
                                </div>
                            </div>
                            <Badge variant="info" className="w-fit font-mono">
                                Mendukung: .KMZ · .KML · .GEOJSON
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="pt-5">
                        <form
                            onSubmit={handleUploadSubmit}
                            className="space-y-4"
                        >
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="map-type">
                                        Kategori Peta
                                    </Label>
                                    <Select
                                        value={form.data.type}
                                        onValueChange={(
                                            val: 'LP2B' | 'LSD',
                                        ) => {
                                            form.setData('type', val);
                                            form.setData(
                                                'name',
                                                `Peta ${val} Kec. ${form.data.kecamatan} Tahun ${form.data.year}`,
                                            );
                                        }}
                                    >
                                        <SelectTrigger id="map-type">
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
                                    <Label htmlFor="map-year">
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
                                    <Label htmlFor="map-kecamatan">
                                        Wilayah Kecamatan (Kab. Indramayu)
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
                                        <SelectTrigger id="map-kecamatan">
                                            <SelectValue placeholder="Pilih Kecamatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {availableKecamatan.map((kec) => (
                                                <SelectItem
                                                    key={kec}
                                                    value={kec}
                                                >
                                                    Kecamatan {kec}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={form.errors.kecamatan}
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="map-name">
                                        Nama Dokumen Peta Kecamatan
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
                                    <Label htmlFor="map-description">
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
                                    <InputError
                                        message={form.errors.description}
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="geojson-file">
                                        File Peta Kecamatan (.kmz / .kml /
                                        .geojson / .json)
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
                                        className="cursor-pointer py-1.5 text-xs file:mr-3 file:rounded-[6px] file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-xs file:font-medium file:text-primary"
                                    />
                                    {convertingFile && (
                                        <div className="flex items-center gap-2 rounded-[6px] border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">
                                            <Spinner className="size-3.5" />
                                            <span>
                                                Mengonversi file KMZ/KML ke
                                                GeoJSON & menganalisis poligon
                                                lahan...
                                            </span>
                                        </div>
                                    )}
                                    {!convertingFile && convertedPreview && (
                                        <div className="flex flex-col justify-between gap-2.5 rounded-[8px] border border-[#34A853]/40 bg-[#34A853]/[0.06] p-3 sm:flex-row sm:items-center">
                                            <div className="space-y-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Badge
                                                        variant="success"
                                                        className="text-[10px]"
                                                    >
                                                        {convertedPreview.source_format !==
                                                        'GEOJSON'
                                                            ? `${convertedPreview.source_format} → GEOJSON BERHASIL`
                                                            : 'GEOJSON VALID'}
                                                    </Badge>
                                                    <span className="font-mono text-xs font-semibold text-foreground">
                                                        {
                                                            convertedPreview.feature_count
                                                        }{' '}
                                                        Poligon
                                                    </span>
                                                    <span className="font-mono text-xs text-muted-foreground">
                                                        (±
                                                        {convertedPreview.total_area_ha.toLocaleString(
                                                            'id-ID',
                                                        )}{' '}
                                                        Ha)
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-muted-foreground">
                                                    File siap diunggah sebagai
                                                    layer{' '}
                                                    <strong>
                                                        {form.data.type}
                                                    </strong>{' '}
                                                    Kec.{' '}
                                                    <strong>
                                                        {form.data.kecamatan}
                                                    </strong>{' '}
                                                    atau diunduh sebagai file
                                                    .geojson.
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={
                                                        handleDownloadConvertedGeoJson
                                                    }
                                                    className="h-8 gap-1.5 text-xs"
                                                >
                                                    <Download className="size-3.5" />
                                                    Unduh .GeoJSON
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                    {uploadingChunks && uploadProgressText && (
                                        <div className="flex items-center gap-2 rounded-[6px] border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
                                            <Spinner className="size-3.5" />
                                            <span>{uploadProgressText}</span>
                                        </div>
                                    )}
                                    {uploadSuccessMessage && (
                                        <div className="flex items-start gap-2.5 rounded-[8px] border border-[#34A853]/40 bg-[#34A853]/10 p-3 text-xs font-medium text-[#34A853]">
                                            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                                            <span>{uploadSuccessMessage}</span>
                                        </div>
                                    )}
                                    {conversionError && (
                                        <div className="rounded-[8px] border border-destructive/40 bg-destructive/10 p-3 text-xs font-medium text-destructive">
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

                            <div className="flex flex-col justify-between gap-4 rounded-[8px] border border-border bg-secondary/50 p-3.5 lg:flex-row lg:items-center">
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
                                            className="cursor-pointer text-xs leading-snug font-normal text-foreground"
                                        >
                                            Aktifkan file kecamatan ini pada
                                            peta publik & pengecekan koordinat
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
                                            className="cursor-pointer text-xs leading-snug font-normal text-muted-foreground"
                                        >
                                            Nonaktifkan otomatis file versi lama
                                            pada Kecamatan dan Tahun yang sama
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
                                        <Spinner className="mr-2" />
                                    ) : (
                                        <FolderUp className="size-4" />
                                    )}
                                    {uploadingChunks
                                        ? 'Menyimpan ke Database...'
                                        : convertedPreview?.source_format ===
                                                'KMZ' ||
                                            convertedPreview?.source_format ===
                                                'KML'
                                          ? `Konversi & Unggah ${form.data.type} Kec. ${form.data.kecamatan}`
                                          : `Unggah Peta ${form.data.type} Kec. ${form.data.kecamatan}`}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>

                {/* Uploaded Annual Per-Kecamatan LP2B & LSD Maps Repository */}
                <Card>
                    <CardHeader className="border-b border-border pb-4">
                        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                            <div>
                                <CardTitle className="text-lg">
                                    Daftar File GeoJSON LP2B & LSD per Kecamatan
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Kelola file GeoJSON per Kecamatan yang
                                    diperbarui setiap tahun beserta status
                                    penayangannya di dashboard publik.
                                </CardDescription>
                            </div>

                            {/* Filter Controls: Kategori, Kecamatan, Tahun */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex rounded-[8px] border border-border bg-secondary p-1">
                                    {(['ALL', 'LP2B', 'LSD'] as const).map(
                                        (tab) => (
                                            <button
                                                key={tab}
                                                type="button"
                                                onClick={() =>
                                                    setFilterType(tab)
                                                }
                                                className={`rounded-[6px] px-3 py-1.5 text-xs font-medium transition-all ${
                                                    filterType === tab
                                                        ? 'bg-card text-primary shadow-xs'
                                                        : 'text-muted-foreground hover:text-foreground'
                                                }`}
                                            >
                                                {tab === 'ALL'
                                                    ? 'Semua Kategori'
                                                    : `Layer ${tab}`}
                                            </button>
                                        ),
                                    )}
                                </div>

                                <Select
                                    value={filterKecamatan}
                                    onValueChange={setFilterKecamatan}
                                >
                                    <SelectTrigger className="h-9 w-[195px] text-xs">
                                        <Filter className="mr-1.5 size-3.5 text-muted-foreground" />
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
                                    <SelectTrigger className="h-9 w-[140px] text-xs">
                                        <Calendar className="mr-1.5 size-3.5 text-muted-foreground" />
                                        <SelectValue placeholder="Semua Tahun" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua Tahun
                                        </SelectItem>
                                        {availableYears.map((yr) => (
                                            <SelectItem
                                                key={yr}
                                                value={String(yr)}
                                            >
                                                Tahun {yr}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="pt-6">
                        {filteredMaps.length === 0 ? (
                            <EmptyState
                                icon={FileCode2}
                                title="Belum Ada File GeoJSON pada Filter Ini"
                                description="Silakan unggah file GeoJSON LP2B atau LSD untuk Kecamatan terkait menggunakan formulir di atas."
                            />
                        ) : (
                            <div className="space-y-4">
                                <div className="space-y-3">
                                    {paginatedMaps.map((map) => {
                                        const isSelected =
                                            selectedPreviewMap?.id === map.id;

                                        return (
                                            <div
                                                key={map.id}
                                                className={`flex flex-col justify-between gap-4 rounded-[8px] border p-4 transition-all lg:flex-row lg:items-center ${
                                                    isSelected
                                                        ? 'border-primary bg-primary/[0.03]'
                                                        : 'border-border bg-card hover:bg-secondary/40'
                                                }`}
                                            >
                                                <div className="space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Badge
                                                            variant={
                                                                map.type ===
                                                                'LP2B'
                                                                    ? 'success'
                                                                    : 'default'
                                                            }
                                                        >
                                                            {map.type}
                                                        </Badge>
                                                        <Badge
                                                            variant="warning"
                                                            className="gap-1"
                                                        >
                                                            <MapPin className="size-3" />
                                                            KEC. {map.kecamatan}
                                                        </Badge>
                                                        <Badge
                                                            variant="outline"
                                                            className="font-mono"
                                                        >
                                                            TAHUN {map.year}
                                                        </Badge>
                                                        {map.is_active ? (
                                                            <Badge
                                                                variant="success"
                                                                className="gap-1"
                                                            >
                                                                <CheckCircle2 className="size-3" />
                                                                Aktif di Publik
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="secondary">
                                                                Arsip / Nonaktif
                                                            </Badge>
                                                        )}
                                                    </div>

                                                    <h3 className="text-base font-medium text-foreground">
                                                        {map.name}
                                                    </h3>

                                                    {map.description && (
                                                        <p className="text-xs text-muted-foreground">
                                                            {map.description}
                                                        </p>
                                                    )}

                                                    <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-muted-foreground">
                                                        <span>
                                                            Kecamatan:{' '}
                                                            <strong className="text-foreground">
                                                                {map.kecamatan}
                                                            </strong>
                                                        </span>
                                                        <span>
                                                            Poligon:{' '}
                                                            <strong className="text-foreground">
                                                                {
                                                                    map.feature_count
                                                                }
                                                            </strong>
                                                        </span>
                                                        <span>
                                                            Luas Total:{' '}
                                                            <strong className="text-foreground">
                                                                {map.total_area_ha?.toLocaleString(
                                                                    'id-ID',
                                                                ) ?? '-'}{' '}
                                                                Ha
                                                            </strong>
                                                        </span>
                                                        {map.original_filename && (
                                                            <span>
                                                                File:{' '}
                                                                {
                                                                    map.original_filename
                                                                }
                                                            </span>
                                                        )}
                                                        {map.updated_at && (
                                                            <span>
                                                                Diperbarui:{' '}
                                                                {map.updated_at}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant={
                                                            isSelected
                                                                ? 'default'
                                                                : 'outline'
                                                        }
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
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            handleToggleActive(
                                                                map,
                                                            )
                                                        }
                                                    >
                                                        <Power className="size-3.5" />
                                                        {map.is_active
                                                            ? 'Nonaktifkan'
                                                            : 'Aktifkan'}
                                                    </Button>

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        asChild
                                                    >
                                                        <a
                                                            href={
                                                                map.geojson_url
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            <Download className="size-3.5" />
                                                            GeoJSON
                                                        </a>
                                                    </Button>

                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={() =>
                                                            handleDeleteMap(map)
                                                        }
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                        Hapus
                                                    </Button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Pagination Controls */}
                                <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-4 sm:flex-row">
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                        <span>
                                            Menampilkan{' '}
                                            <strong className="font-mono text-foreground">
                                                {startItemIndex}
                                            </strong>{' '}
                                            -{' '}
                                            <strong className="font-mono text-foreground">
                                                {endItemIndex}
                                            </strong>{' '}
                                            dari{' '}
                                            <strong className="font-mono text-foreground">
                                                {filteredMaps.length}
                                            </strong>{' '}
                                            file
                                        </span>
                                        <div className="flex items-center gap-1.5 border-l border-border pl-3">
                                            <span>Per halaman:</span>
                                            <Select
                                                value={String(pageSize)}
                                                onValueChange={(val) =>
                                                    setPageSize(Number(val))
                                                }
                                            >
                                                <SelectTrigger className="h-8 w-[72px] font-mono text-xs">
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
                                                className="size-8 p-0"
                                                disabled={safeCurrentPage <= 1}
                                                onClick={() =>
                                                    setCurrentPage(1)
                                                }
                                                title="Halaman Pertama"
                                            >
                                                <ChevronsLeft className="size-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="size-8 p-0"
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
                                                            className="px-1 text-xs text-muted-foreground"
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
                                                            className="size-8 p-0 font-mono text-xs"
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
                                                className="size-8 p-0"
                                                disabled={
                                                    safeCurrentPage >=
                                                    totalPages
                                                }
                                                onClick={() =>
                                                    setCurrentPage((p) =>
                                                        Math.min(
                                                            totalPages,
                                                            p + 1,
                                                        ),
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
                                                className="size-8 p-0"
                                                disabled={
                                                    safeCurrentPage >=
                                                    totalPages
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
                            </div>
                        )}
                    </CardContent>
                </Card>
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
