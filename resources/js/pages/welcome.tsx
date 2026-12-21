import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    Compass,
    Crosshair,
    FileCode2,
    Filter,
    Globe,
    Layers,
    LocateFixed,
    LogIn,
    MapPin,
    MapPinned,
    Navigation,
    Search,
    ShieldCheck,
    SlidersHorizontal,
    Sprout,
    UserPlus,
} from 'lucide-react';
import {
    type FormEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { BackToTop } from '@/components/back-to-top';
import HeroBanner from '@/components/hero-banner';
import InteractiveGisMap from '@/components/interactive-gis-map';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
    type CoordinateCheckResult,
    findMatchingFeatureProperties,
    type GeoJsonFeatureCollection,
    parseCombinedCoordinate,
    type SpatialMapItem,
} from '@/lib/geo-utils';
import { dashboard, login, register } from '@/routes';
import { checkCoordinate as checkCoordinateRoute } from '@/routes/peta';
import { index as spatialMapsIndex } from '@/routes/spatial-maps';

const DEFAULT_INDRAMAYU_KECAMATAN = [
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

// In-memory client cache for fetched GeoJSON layers to ensure 0ms instant layer toggling
const geoJsonClientCache = new Map<string, GeoJsonFeatureCollection>();

export interface LayerProgressState {
    type: 'LSD' | 'LP2B';
    percent: number;
    message: string;
}

/**
 * Download a GeoJSON map layer with real-time streaming progress tracking
 */
async function fetchGeoJsonWithProgress(
    url: string,
    layerName: 'LSD' | 'LP2B',
    onProgress: (percent: number, message: string) => void,
    signal?: AbortSignal,
): Promise<GeoJsonFeatureCollection | null> {
    onProgress(10, `Menghubungkan ke server data ${layerName}...`);

    const response = await fetch(url, { signal });
    if (!response.ok) {
        throw new Error(`Gagal memuat data: HTTP ${response.status}`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    const totalBytes = contentLengthHeader
        ? parseInt(contentLengthHeader, 10)
        : null;

    if (!response.body) {
        onProgress(50, `Mengunduh data peta ${layerName}...`);
        const data = (await response.json()) as GeoJsonFeatureCollection;
        onProgress(100, `Merender layer ${layerName}...`);
        return data;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let receivedBytes = 0;

    onProgress(20, `Mengunduh data spasial ${layerName}...`);

    while (true) {
        const { done, value } = await reader.read();
        if (done) {
            break;
        }
        if (value) {
            chunks.push(value);
            receivedBytes += value.length;

            const mb = (receivedBytes / (1024 * 1024)).toFixed(1);
            if (totalBytes && totalBytes > 0) {
                const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
                const pct = Math.min(
                    88,
                    Math.max(20, Math.round((receivedBytes / totalBytes) * 88)),
                );
                onProgress(pct, `Mengunduh: ${mb} MB / ${totalMb} MB (${pct}%)`);
            } else {
                const estimatedPct = Math.min(
                    88,
                    Math.max(
                        20,
                        Math.round((receivedBytes / (3 * 1024 * 1024)) * 80),
                    ),
                );
                onProgress(estimatedPct, `Mengunduh: ${mb} MB...`);
            }
        }
    }

    onProgress(90, `Mengekstrak poligon & geometri ${layerName}...`);

    const concatenated = new Uint8Array(receivedBytes);
    let offset = 0;
    for (const chunk of chunks) {
        concatenated.set(chunk, offset);
        offset += chunk.length;
    }

    const textDecoder = new TextDecoder('utf-8');
    const jsonString = textDecoder.decode(concatenated);

    onProgress(96, `Memproses data peta spasial...`);
    const data = JSON.parse(jsonString) as GeoJsonFeatureCollection;

    onProgress(100, `Merender poligon ke peta...`);
    return data;
}

interface WelcomeProps {
    canRegister?: boolean;
    spatialMaps?: SpatialMapItem[];
    availableYears?: number[];
    defaultYear?: number;
}

export default function Welcome({
    canRegister = true,
    spatialMaps = [],
    availableYears = [],
    defaultYear,
}: WelcomeProps) {
    const { auth } = usePage().props;

    // Filter states (Default non-aktif untuk filter layer LP2B dan LSD)
    const [selectedYear, setSelectedYear] = useState<number>(
        defaultYear ?? availableYears[0] ?? new Date().getFullYear(),
    );
    const [showLp2b, setShowLp2b] = useState<boolean>(false);
    const [showLsd, setShowLsd] = useState<boolean>(false);
    const [showKecamatan, setShowKecamatan] = useState<boolean>(true);
    const [showDesa, setShowDesa] = useState<boolean>(false);
    const [selectedKecamatan, setSelectedKecamatan] = useState<string>('ALL');

    // GeoJSON Layer states
    const [kecamatanGeoJson, setKecamatanGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [desaGeoJson, setDesaGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [lp2bGeoJson, setLp2bGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [lsdGeoJson, setLsdGeoJson] =
        useState<GeoJsonFeatureCollection | null>(null);
    const [loadingLp2b, setLoadingLp2b] = useState<boolean>(false);
    const [loadingLsd, setLoadingLsd] = useState<boolean>(false);
    const [loadingProgress, setLoadingProgress] =
        useState<LayerProgressState | null>(null);

    // Coordinate Checker states
    const [latitudeInput, setLatitudeInput] = useState<string>('-6.494500');
    const [longitudeInput, setLongitudeInput] = useState<string>('107.921200');
    const [quickPasteInput, setQuickPasteInput] = useState<string>('');
    const [gpsLoading, setGpsLoading] = useState<boolean>(false);
    const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(
        null,
    );
    const [checkingCoordinate, setCheckingCoordinate] =
        useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [checkResult, setCheckResult] =
        useState<CoordinateCheckResult | null>(null);
    const [shouldCenterMap, setShouldCenterMap] = useState<boolean>(false);

    // Active LP2B & LSD maps for the selected year (across all uploaded Kecamatan)
    const activeLp2bMaps = useMemo(() => {
        const byYear = spatialMaps.filter(
            (m) => m.type === 'LP2B' && m.year === selectedYear,
        );
        return byYear.length > 0
            ? byYear
            : spatialMaps.filter((m) => m.type === 'LP2B');
    }, [spatialMaps, selectedYear]);

    const activeLsdMaps = useMemo(() => {
        const byYear = spatialMaps.filter(
            (m) => m.type === 'LSD' && m.year === selectedYear,
        );
        return byYear.length > 0
            ? byYear
            : spatialMaps.filter((m) => m.type === 'LSD');
    }, [spatialMaps, selectedYear]);

    const totalLp2bPolygons = useMemo(
        () => activeLp2bMaps.reduce((sum, m) => sum + m.feature_count, 0),
        [activeLp2bMaps],
    );

    const totalLsdPolygons = useMemo(
        () => activeLsdMaps.reduce((sum, m) => sum + m.feature_count, 0),
        [activeLsdMaps],
    );

    // Load Base Maps (/peta/indramayu_kecamatan.json & /peta/indramayu_desa.json)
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

    // Load Combined per-Kecamatan LP2B GeoJSON for selected year & kecamatan (Lazy: only when layer is enabled)
    useEffect(() => {
        if (!showLp2b) {
            return;
        }

        const cacheKey = `LP2B_${selectedYear}_${selectedKecamatan}`;
        const cached = geoJsonClientCache.get(cacheKey);
        if (cached) {
            setLp2bGeoJson(cached);
            return;
        }

        let cancelled = false;
        const abortController = new AbortController();
        setLoadingLp2b(true);
        setLoadingProgress({
            type: 'LP2B',
            percent: 10,
            message: 'Memulai pengunduhan data LP2B...',
        });

        const url =
            selectedKecamatan && selectedKecamatan !== 'ALL'
                ? `/peta/combined/LP2B/${selectedYear}/geojson?kecamatan=${encodeURIComponent(selectedKecamatan)}`
                : `/peta/combined/LP2B/${selectedYear}/geojson`;

        fetchGeoJsonWithProgress(
            url,
            'LP2B',
            (percent, message) => {
                if (!cancelled) {
                    setLoadingProgress({ type: 'LP2B', percent, message });
                }
            },
            abortController.signal,
        )
            .then((data) => {
                if (!cancelled && data) {
                    geoJsonClientCache.set(cacheKey, data);
                    setLp2bGeoJson(data);
                    setLoadingProgress({
                        type: 'LP2B',
                        percent: 100,
                        message: 'Layer LP2B berhasil dimuat!',
                    });
                    setTimeout(() => {
                        if (!cancelled) {
                            setLoadingProgress((curr) =>
                                curr?.type === 'LP2B' ? null : curr,
                            );
                        }
                    }, 800);
                }
            })
            .catch((err) => {
                if (!cancelled && err?.name !== 'AbortError') {
                    console.error('Error loading LP2B:', err);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingLp2b(false);
                }
            });

        return () => {
            cancelled = true;
            abortController.abort();
            setLoadingLp2b(false);
            setLoadingProgress((curr) => (curr?.type === 'LP2B' ? null : curr));
        };
    }, [showLp2b, selectedYear, selectedKecamatan]);

    // Load Combined per-Kecamatan LSD GeoJSON for selected year & kecamatan (Lazy: only when layer is enabled)
    useEffect(() => {
        if (!showLsd) {
            return;
        }

        const cacheKey = `LSD_${selectedYear}_${selectedKecamatan}`;
        const cached = geoJsonClientCache.get(cacheKey);
        if (cached) {
            setLsdGeoJson(cached);
            return;
        }

        let cancelled = false;
        const abortController = new AbortController();
        setLoadingLsd(true);
        setLoadingProgress({
            type: 'LSD',
            percent: 10,
            message: 'Memulai pengunduhan data LSD...',
        });

        const url =
            selectedKecamatan && selectedKecamatan !== 'ALL'
                ? `/peta/combined/LSD/${selectedYear}/geojson?kecamatan=${encodeURIComponent(selectedKecamatan)}`
                : `/peta/combined/LSD/${selectedYear}/geojson`;

        fetchGeoJsonWithProgress(
            url,
            'LSD',
            (percent, message) => {
                if (!cancelled) {
                    setLoadingProgress({ type: 'LSD', percent, message });
                }
            },
            abortController.signal,
        )
            .then((data) => {
                if (!cancelled && data) {
                    geoJsonClientCache.set(cacheKey, data);
                    setLsdGeoJson(data);
                    setLoadingProgress({
                        type: 'LSD',
                        percent: 100,
                        message: 'Layer LSD berhasil dimuat!',
                    });
                    setTimeout(() => {
                        if (!cancelled) {
                            setLoadingProgress((curr) =>
                                curr?.type === 'LSD' ? null : curr,
                            );
                        }
                    }, 800);
                }
            })
            .catch((err) => {
                if (!cancelled && err?.name !== 'AbortError') {
                    console.error('Error loading LSD:', err);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingLsd(false);
                }
            });

        return () => {
            cancelled = true;
            abortController.abort();
            setLoadingLsd(false);
            setLoadingProgress((curr) => (curr?.type === 'LSD' ? null : curr));
        };
    }, [showLsd, selectedYear, selectedKecamatan]);

    // Extract sorted Kecamatan list from GeoJSON or fallback
    const kecamatanOptions = useMemo(() => {
        if (!kecamatanGeoJson || !Array.isArray(kecamatanGeoJson.features)) {
            return DEFAULT_INDRAMAYU_KECAMATAN;
        }

        const names = new Set<string>();
        for (const feature of kecamatanGeoJson.features) {
            const name = String(feature?.properties?.nmkec ?? '').trim();
            if (name) {
                names.add(name.toUpperCase());
            }
        }

        return names.size > 0
            ? Array.from(names).sort((a, b) => a.localeCompare(b))
            : DEFAULT_INDRAMAYU_KECAMATAN;
    }, [kecamatanGeoJson]);

    // Race-condition prevention: cancel stale requests and discard out-of-order network responses
    const activeCheckIdRef = useRef<number>(0);
    const abortControllerRef = useRef<AbortController | null>(null);

    // Perform spatial coordinate check (client-side instant + server-side verification)
    const executeCoordinateCheck = useCallback(
        async (lat: number, lng: number) => {
            if (
                !Number.isFinite(lat) ||
                !Number.isFinite(lng) ||
                lat < -90 ||
                lat > 90 ||
                lng < -180 ||
                lng > 180
            ) {
                setErrorMessage(
                    'Koordinat tidak valid. Pastikan Latitude berada di antara -90 s/d 90 dan Longitude di antara -180 s/d 180.',
                );
                return;
            }

            // Abort ongoing in-flight fetch from previous click
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            const abortController = new AbortController();
            abortControllerRef.current = abortController;

            const checkId = ++activeCheckIdRef.current;

            setErrorMessage(null);
            setCheckingCoordinate(true);

            // 1. Instant Client-Side Ray-Casting Check if layers are loaded
            const clientKec = findMatchingFeatureProperties(
                lat,
                lng,
                kecamatanGeoJson,
            );
            const clientDesa = findMatchingFeatureProperties(
                lat,
                lng,
                desaGeoJson,
            );
            const clientLp2b = findMatchingFeatureProperties(
                lat,
                lng,
                lp2bGeoJson,
            );
            const clientLsd = findMatchingFeatureProperties(
                lat,
                lng,
                lsdGeoJson,
            );

            // Instantly place/update marker at the exact clicked location
            setCheckResult({
                coordinate: { latitude: lat, longitude: lng },
                year: selectedYear,
                in_indramayu: clientKec !== null || clientDesa !== null,
                kecamatan: clientKec,
                desa: clientDesa,
                lp2b: {
                    inside: clientLp2b !== null,
                    map_name: clientLp2b?.NAMA_PETA
                        ? String(clientLp2b.NAMA_PETA)
                        : null,
                    kecamatan: clientLp2b?.KECAMATAN
                        ? String(clientLp2b.KECAMATAN)
                        : null,
                    year: selectedYear,
                    properties: clientLp2b,
                },
                lsd: {
                    inside: clientLsd !== null,
                    map_name: clientLsd?.NAMA_PETA
                        ? String(clientLsd.NAMA_PETA)
                        : null,
                    kecamatan: clientLsd?.KECAMATAN
                        ? String(clientLsd.KECAMATAN)
                        : null,
                    year: selectedYear,
                    properties: clientLsd,
                },
            });

            // 2. Authoritative Server-Side Verification
            try {
                const csrfMeta = document.querySelector(
                    'meta[name="csrf-token"]',
                );
                const csrfToken = csrfMeta?.getAttribute('content') ?? '';
                const xsrfCookie = document.cookie
                    .split('; ')
                    .find((row) => row.startsWith('XSRF-TOKEN='))
                    ?.split('=')[1];

                const response = await fetch(checkCoordinateRoute().url, {
                    method: 'POST',
                    signal: abortController.signal,
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
                        ...(xsrfCookie
                            ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrfCookie) }
                            : {}),
                    },
                    body: JSON.stringify({
                        latitude: lat,
                        longitude: lng,
                        year: selectedYear,
                    }),
                });

                if (response.ok) {
                    // Only update if this response is still the latest check ID
                    if (activeCheckIdRef.current === checkId) {
                        const serverData =
                            (await response.json()) as CoordinateCheckResult;
                        setCheckResult(serverData);
                    }
                }
            } catch (err: unknown) {
                if (err instanceof DOMException && err.name === 'AbortError') {
                    // Request was intentionally aborted by a newer user click
                    return;
                }
                // Keep instant client-side result if offline
            } finally {
                if (activeCheckIdRef.current === checkId) {
                    setCheckingCoordinate(false);
                }
            }
        },
        [kecamatanGeoJson, desaGeoJson, lp2bGeoJson, lsdGeoJson, selectedYear],
    );

    const handleManualCheckSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const lat = Number(latitudeInput);
        const lng = Number(longitudeInput);
        setGpsAccuracyMeters(null);
        setShouldCenterMap(true);
        void executeCoordinateCheck(lat, lng);
    };

    const handleQuickPasteChange = (value: string) => {
        setQuickPasteInput(value);
        const parsed = parseCombinedCoordinate(value);
        if (parsed) {
            setLatitudeInput(String(parsed.latitude));
            setLongitudeInput(String(parsed.longitude));
        }
    };

    // Automatic GPS Detection from Mobile / Device
    const handleDetectDeviceGps = () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setErrorMessage(
                'Perangkat atau peramban Anda tidak mendukung fitur Geolocation GPS.',
            );
            return;
        }

        setGpsLoading(true);
        setErrorMessage(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = Number(position.coords.latitude.toFixed(6));
                const lng = Number(position.coords.longitude.toFixed(6));
                const accuracy = Math.round(position.coords.accuracy);

                setLatitudeInput(String(lat));
                setLongitudeInput(String(lng));
                setQuickPasteInput(`${lat}, ${lng}`);
                setGpsAccuracyMeters(accuracy);
                setGpsLoading(false);
                setShouldCenterMap(true);

                void executeCoordinateCheck(lat, lng);
            },
            (err) => {
                setGpsLoading(false);
                if (err.code === err.PERMISSION_DENIED) {
                    setErrorMessage(
                        'Izin akses lokasi GPS ditolak. Aktifkan izin lokasi pada browser/HP Anda atau masukkan koordinat secara manual.',
                    );
                } else if (err.code === err.TIMEOUT) {
                    setErrorMessage(
                        'Waktu pembacaan sinyal GPS habis. Silakan coba kembali di area terbuka atau masukkan koordinat manual.',
                    );
                } else {
                    setErrorMessage(
                        'Gagal membaca koordinat GPS dari perangkat. Silakan masukkan Latitude dan Longitude secara manual.',
                    );
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 0,
            },
        );
    };

    const handleMapClickCoordinate = useCallback(
        (lat: number, lng: number) => {
            setLatitudeInput(String(lat));
            setLongitudeInput(String(lng));
            setQuickPasteInput(`${lat}, ${lng}`);
            setGpsAccuracyMeters(null);
            setShouldCenterMap(false);
            void executeCoordinateCheck(lat, lng);
        },
        [executeCoordinateCheck],
    );

    const checkSummaryPopupHtml = useMemo(() => {
        if (!checkResult) {
            return undefined;
        }

        const lp2bBadge = checkResult.lp2b.inside
            ? '<span style="display:inline-block;background:#34A853;color:#fff;font-weight:700;font-size:10px;padding:2px 6px;border-radius:4px;margin-right:4px;">MASUK LP2B</span>'
            : '<span style="display:inline-block;background:#E8EAED;color:#3C4043;font-weight:600;font-size:10px;padding:2px 6px;border-radius:4px;margin-right:4px;">NON-LP2B</span>';

        const lsdBadge = checkResult.lsd.inside
            ? '<span style="display:inline-block;background:#4285F4;color:#fff;font-weight:700;font-size:10px;padding:2px 6px;border-radius:4px;">MASUK LSD</span>'
            : '<span style="display:inline-block;background:#E8EAED;color:#3C4043;font-weight:600;font-size:10px;padding:2px 6px;border-radius:4px;">NON-LSD</span>';

        const kecName = String(
            checkResult.kecamatan?.nmkec ??
                checkResult.desa?.KECAMATAN ??
                'Luar Kab. Indramayu',
        );
        const desaName = String(checkResult.desa?.DESA ?? '-');

        return `<div style="font-family: Roboto, sans-serif; min-width: 210px;">
            <div style="margin-bottom: 6px;">${lp2bBadge}${lsdBadge}</div>
            <div style="font-size: 13px; font-weight: 700; color: #202124;">Desa ${desaName}, Kec. ${kecName}</div>
            <div style="font-size: 11px; color: #5F6368; margin-top: 4px; font-family: 'JetBrains Mono', monospace;">
                ${checkResult.coordinate.latitude.toFixed(6)}, ${checkResult.coordinate.longitude.toFixed(6)}
            </div>
        </div>`;
    }, [checkResult]);

    return (
        <>
            <Head title="Dashboard Geospasial LP2B & LSD — Cek Koordinat Lahan" />

            <div className="min-h-[100dvh] bg-canvas text-[#1E293B] dark:bg-background dark:text-foreground">
                {/* Sticky Top Header (GovTech Navy Shell Header) */}
                <header className="z-sticky sticky top-0 z-[200] h-16 border-b border-white/10 bg-shell text-white shadow-md">
                    <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                            <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm">
                                <Layers className="size-4.5" strokeWidth={1.75} />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[15px] font-bold tracking-tight text-white">
                                        DKPP WebGIS Indramayu
                                    </span>
                                    <span className="hidden rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-bold text-slate-900 sm:inline-flex">
                                        LP2B &amp; LSD
                                    </span>
                                </div>
                                <p className="hidden text-xs text-blue-100/80 sm:block">
                                    Dinas Ketahanan Pangan dan Pertanian Kabupaten Indramayu
                                </p>
                            </div>
                        </div>

                        <nav className="flex items-center gap-2">
                            {auth.user ? (
                                <>
                                    <Link
                                        href={spatialMapsIndex()}
                                        className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/15"
                                    >
                                        <Layers className="size-3.5" />
                                        <span className="hidden sm:inline">Kelola LP2B &amp; LSD</span>
                                    </Link>
                                    <Link
                                        href={dashboard()}
                                        className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#2574C7] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1D85E5]"
                                    >
                                        Dashboard Admin
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/15"
                                    >
                                        <LogIn className="size-3.5" />
                                        Masuk Admin
                                    </Link>
                                    {canRegister && (
                                        <Link
                                            href={register()}
                                            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#2574C7] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1D85E5]"
                                        >
                                            <UserPlus className="size-3.5" />
                                            Daftar
                                        </Link>
                                    )}
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                {/* Hero Banner Modern & Menarik */}
                <HeroBanner
                    selectedYear={selectedYear}
                    activeLp2bCount={activeLp2bMaps.length}
                    activeLsdCount={activeLsdMaps.length}
                    totalLp2bPolygons={totalLp2bPolygons}
                    totalLsdPolygons={totalLsdPolygons}
                    gpsLoading={gpsLoading}
                    onDetectGps={handleDetectDeviceGps}
                    onTrySampleCoordinate={(lat, lng) => {
                        setLatitudeInput(lat.toFixed(6));
                        setLongitudeInput(lng.toFixed(6));
                        void executeCoordinateCheck(lat, lng);
                    }}
                />

                {/* Main Content Container */}
                <main className="relative z-0 mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6 md:py-8">
                    {/* Interactive Layer & Kecamatan Filter Bar */}
                    <section className="animate-material-in shadow-material rounded-[8px] border border-border bg-card p-4">
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                            {/* Layer Toggles */}
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                    <SlidersHorizontal className="size-3.5 text-primary" />
                                    Filter Layer Peta:
                                </span>

                                <button
                                    type="button"
                                    onClick={() => setShowLp2b((prev) => !prev)}
                                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all ${
                                        showLp2b
                                            ? 'border-[#34A853] bg-[#34A853]/12 text-[#1E7E34] dark:text-[#81C995]'
                                            : 'border-border bg-secondary text-muted-foreground'
                                    }`}
                                >
                                    {loadingLp2b ? (
                                        <div className="flex items-center gap-1.5">
                                            <Spinner className="size-3 text-[#34A853]" />
                                            <span>Layer LP2B</span>
                                            {loadingProgress?.type === 'LP2B' && (
                                                <span className="rounded bg-[#34A853]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1E7E34] dark:text-[#81C995]">
                                                    {loadingProgress.percent}%
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                            <span className="size-2.5 rounded-full bg-[#34A853]" />
                                            Layer LP2B
                                            <span className="font-mono text-[10px] opacity-80">
                                                ({activeLp2bMaps.length} Kec ·{' '}
                                                {totalLp2bPolygons} Poligon)
                                            </span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowLsd((prev) => !prev)}
                                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all ${
                                        showLsd
                                            ? 'border-primary bg-primary/12 text-primary'
                                            : 'border-border bg-secondary text-muted-foreground'
                                    }`}
                                >
                                    {loadingLsd ? (
                                        <div className="flex items-center gap-1.5">
                                            <Spinner className="size-3 text-primary" />
                                            <span>Layer LSD</span>
                                            {loadingProgress?.type === 'LSD' && (
                                                <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                                                    {loadingProgress.percent}%
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <>
                                            <span className="size-2.5 rounded-full bg-primary" />
                                            Layer LSD
                                            <span className="font-mono text-[10px] opacity-80">
                                                ({activeLsdMaps.length} Kec ·{' '}
                                                {totalLsdPolygons} Poligon)
                                            </span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowKecamatan((prev) => !prev)
                                    }
                                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all ${
                                        showKecamatan
                                            ? 'border-[#FBBC05] bg-[#FBBC05]/15 text-[#B06000] dark:text-[#FDD663]'
                                            : 'border-border bg-secondary text-muted-foreground'
                                    }`}
                                >
                                    <span className="size-2.5 rounded-full bg-[#FBBC05]" />
                                    Batas Kecamatan
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowDesa((prev) => !prev)}
                                    className={`inline-flex items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-all ${
                                        showDesa
                                            ? 'border-[#00BCD4] bg-[#00BCD4]/15 text-[#00838F] dark:text-[#4DD0E1]'
                                            : 'border-border bg-secondary text-muted-foreground'
                                    }`}
                                >
                                    <span className="size-2.5 rounded-full bg-[#00BCD4]" />
                                    Batas Desa
                                </button>
                            </div>

                            {/* Filter Kecamatan & Filter Tahun */}
                            <div className="flex flex-wrap items-center gap-2.5">
                                <div className="flex items-center gap-2">
                                    <Filter className="size-3.5 text-muted-foreground" />
                                    <Select
                                        value={selectedKecamatan}
                                        onValueChange={setSelectedKecamatan}
                                    >
                                        <SelectTrigger
                                            aria-label="Filter Kecamatan"
                                            className="h-9 w-[210px] text-xs"
                                        >
                                            <SelectValue placeholder="Pilih Kecamatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL">
                                                Semua Kecamatan (31 Kec)
                                            </SelectItem>
                                            {kecamatanOptions.map((kec) => (
                                                <SelectItem
                                                    key={kec}
                                                    value={kec}
                                                >
                                                    Kec. {kec}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {availableYears.length > 0 && (
                                    <Select
                                        value={String(selectedYear)}
                                        onValueChange={(val) =>
                                            setSelectedYear(Number(val))
                                        }
                                    >
                                        <SelectTrigger
                                            aria-label="Filter Tahun Peta"
                                            className="h-9 w-[135px] font-mono text-xs"
                                        >
                                            <Calendar className="mr-1.5 size-3.5 text-primary" />
                                            <SelectValue placeholder="Tahun Peta" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {availableYears.map((yr) => (
                                                <SelectItem
                                                    key={yr}
                                                    value={String(yr)}
                                                >
                                                    Peta {yr}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Full 1-Column Interactive Map of Indramayu & Indonesia + Legend */}
                    <section id="peta-interaktif" className="w-full scroll-mt-20">
                        <Card className="overflow-hidden">
                            <CardHeader className="border-b border-border pb-3">
                                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <Compass className="size-5 text-primary" />
                                            Peta Interaktif Indonesia & Sebaran
                                            LP2B / LSD Indramayu
                                        </CardTitle>
                                        <CardDescription className="text-xs">
                                            Default fokus pada wilayah Kabupaten
                                            Indramayu. Klik langsung pada peta
                                            untuk mengecek koordinat lokasi,
                                            beralih ke Peta Satelit, atau
                                            gunakan filter Kecamatan di atas.
                                        </CardDescription>
                                    </div>
                                    {selectedKecamatan !== 'ALL' && (
                                        <Badge variant="warning">
                                            Filter: KEC. {selectedKecamatan}
                                        </Badge>
                                    )}
                                </div>
                            </CardHeader>

                            <CardContent className="p-3">
                                <InteractiveGisMap
                                    kecamatanGeoJson={kecamatanGeoJson}
                                    desaGeoJson={desaGeoJson}
                                    lp2bGeoJson={lp2bGeoJson}
                                    lsdGeoJson={lsdGeoJson}
                                    showLp2b={showLp2b}
                                    showLsd={showLsd}
                                    showKecamatan={showKecamatan}
                                    showDesa={showDesa}
                                    selectedKecamatan={selectedKecamatan}
                                    checkedCoordinate={
                                        checkResult?.coordinate ?? null
                                    }
                                    checkSummaryHtml={checkSummaryPopupHtml}
                                    onSelectCoordinate={
                                        handleMapClickCoordinate
                                    }
                                    autoCenterCheckedCoordinate={
                                        shouldCenterMap
                                    }
                                    initialView="indramayu"
                                    heightClassName="h-[560px] lg:h-[660px]"
                                    loadingLayer={loadingProgress}
                                    onToggleLp2b={() =>
                                        setShowLp2b((prev) => !prev)
                                    }
                                    onToggleLsd={() =>
                                        setShowLsd((prev) => !prev)
                                    }
                                    onToggleKecamatan={() =>
                                        setShowKecamatan((prev) => !prev)
                                    }
                                    onToggleDesa={() =>
                                        setShowDesa((prev) => !prev)
                                    }
                                    onSelectKecamatan={setSelectedKecamatan}
                                    onSelectYear={setSelectedYear}
                                    selectedYear={selectedYear}
                                    availableYears={availableYears}
                                    kecamatanOptions={kecamatanOptions}
                                    loadingLp2b={loadingLp2b}
                                    loadingLsd={loadingLsd}
                                    activeLp2bCount={activeLp2bMaps.length}
                                    activeLsdCount={activeLsdMaps.length}
                                    totalLp2bPolygons={totalLp2bPolygons}
                                    totalLsdPolygons={totalLsdPolygons}
                                    showBottomLegend={false}
                                />
                            </CardContent>
                        </Card>
                    </section>

                    {/* Self-Service Coordinate Checker & Spatial Analysis Results */}
                    <section
                        id="cek-koordinat"
                        className="grid grid-cols-1 gap-6 lg:grid-cols-12 scroll-mt-20"
                    >
                        {/* Left Column (6 cols): Pengecekan Mandiri Koordinat LP2B & LSD */}
                        <div className="flex flex-col gap-5 lg:col-span-6">
                            <Card>
                                <CardHeader className="border-b border-border pb-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className="flex size-9 items-center justify-center rounded-[8px] bg-primary/10 text-primary">
                                                <Crosshair className="size-5" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-base">
                                                    Cek Mandiri Titik Koordinat
                                                </CardTitle>
                                                <CardDescription className="text-xs">
                                                    Input koordinat manual atau
                                                    baca otomatis dari GPS HP
                                                </CardDescription>
                                            </div>
                                        </div>
                                        <Badge
                                            variant="info"
                                            className="font-mono text-[10px]"
                                        >
                                            WGS84
                                        </Badge>
                                    </div>
                                </CardHeader>

                                <CardContent className="space-y-4 pt-4">
                                    {/* Automatic Mobile / Device GPS Button */}
                                    <div className="rounded-[8px] border border-[#34A853]/30 bg-[#34A853]/[0.06] p-3.5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-1">
                                                <p className="text-xs font-semibold text-foreground">
                                                    Deteksi Otomatis Lokasi
                                                    Perangkat (GPS HP)
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Gunakan sensor GPS ponsel
                                                    Anda untuk membaca titik
                                                    koordinat lahan saat ini.
                                                </p>
                                            </div>
                                            <Navigation className="size-4 shrink-0 text-[#34A853]" />
                                        </div>
                                        <Button
                                            type="button"
                                            onClick={handleDetectDeviceGps}
                                            disabled={gpsLoading}
                                            className="mt-3 w-full gap-2 bg-[#34A853] text-white hover:bg-[#2E9549]"
                                        >
                                            {gpsLoading ? (
                                                <Spinner className="text-white" />
                                            ) : (
                                                <LocateFixed className="size-4" />
                                            )}
                                            {gpsLoading
                                                ? 'Membaca Sinyal GPS Perangkat...'
                                                : 'Ambil Koordinat Otomatis dari HP'}
                                        </Button>
                                        {gpsAccuracyMeters !== null && (
                                            <p className="mt-2 font-mono text-[11px] text-[#34A853]">
                                                Akurasi GPS perangkat: ±
                                                {gpsAccuracyMeters} meter
                                            </p>
                                        )}
                                    </div>

                                    {/* Manual Coordinate Form */}
                                    <form
                                        onSubmit={handleManualCheckSubmit}
                                        className="space-y-3.5"
                                    >
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="quick-paste"
                                                className="text-xs"
                                            >
                                                Tempel Cepat Koordinat (Format
                                                Google Maps: Lat, Lng)
                                            </Label>
                                            <Input
                                                id="quick-paste"
                                                type="text"
                                                value={quickPasteInput}
                                                onChange={(e) =>
                                                    handleQuickPasteChange(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Contoh: -6.494500, 107.921200"
                                                className="font-mono text-xs"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="input-latitude"
                                                    className="text-xs"
                                                >
                                                    Latitude (Lintang)
                                                </Label>
                                                <Input
                                                    id="input-latitude"
                                                    type="number"
                                                    step="any"
                                                    value={latitudeInput}
                                                    onChange={(e) =>
                                                        setLatitudeInput(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="-6.327500"
                                                    className="font-mono text-xs"
                                                    required
                                                />
                                            </div>

                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="input-longitude"
                                                    className="text-xs"
                                                >
                                                    Longitude (Bujur)
                                                </Label>
                                                <Input
                                                    id="input-longitude"
                                                    type="number"
                                                    step="any"
                                                    value={longitudeInput}
                                                    onChange={(e) =>
                                                        setLongitudeInput(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="108.324900"
                                                    className="font-mono text-xs"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        {/* Quick Sample Coordinate Buttons */}
                                        <div className="space-y-1.5">
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                Contoh Titik Uji Cepat (Kab.
                                                Indramayu):
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleMapClickCoordinate(
                                                            -6.4945,
                                                            107.9212,
                                                        )
                                                    }
                                                    className="rounded-[6px] border border-border bg-secondary px-2 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-primary hover:text-primary"
                                                >
                                                    Sampel LP2B & LSD (-6.4945,
                                                    107.9212)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleMapClickCoordinate(
                                                            -6.3373,
                                                            108.3258,
                                                        )
                                                    }
                                                    className="rounded-[6px] border border-border bg-secondary px-2 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-primary hover:text-primary"
                                                >
                                                    Pusat Kab. Indramayu
                                                    (-6.3373, 108.3258)
                                                </button>
                                            </div>
                                        </div>

                                        {errorMessage && (
                                            <Alert variant="destructive">
                                                <AlertTriangle className="size-4" />
                                                <AlertTitle>
                                                    Peringatan Koordinat
                                                </AlertTitle>
                                                <AlertDescription>
                                                    {errorMessage}
                                                </AlertDescription>
                                            </Alert>
                                        )}

                                        <Button
                                            type="submit"
                                            className="w-full gap-2"
                                            disabled={checkingCoordinate}
                                        >
                                            {checkingCoordinate ? (
                                                <Spinner />
                                            ) : (
                                                <Search className="size-4" />
                                            )}
                                            Cek Status Kawasan LP2B & LSD
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right Column (6 cols): Hasil Analisis Spasial Card + Metadata Peta Dasar */}
                        <div className="flex flex-col gap-5 lg:col-span-6">
                            <Card className="border-primary/30">
                                <CardHeader className="border-b border-border pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <ShieldCheck className="size-5 text-primary" />
                                            Hasil Pengecekan Status Kawasan
                                        </CardTitle>
                                        {checkResult && (
                                            <span className="font-mono text-xs text-muted-foreground">
                                                Tahun {checkResult.year}
                                            </span>
                                        )}
                                    </div>
                                </CardHeader>

                                <CardContent className="pt-4">
                                    {!checkResult ? (
                                        <div className="rounded-[8px] border border-dashed border-border bg-secondary/40 p-6 text-center">
                                            <MapPin className="mx-auto mb-2 size-7 text-muted-foreground" />
                                            <p className="text-sm font-medium text-foreground">
                                                Belum Ada Titik yang Diperiksa
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Masukkan koordinat Latitude &
                                                Longitude, tekan tombol GPS HP,
                                                atau klik langsung pada peta di
                                                atas untuk melihat status LP2B
                                                dan LSD.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {/* Status LP2B & LSD Dual Status Cards */}
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                {/* LP2B Status */}
                                                <div
                                                    className={`rounded-[8px] border p-3.5 ${
                                                        checkResult.lp2b.inside
                                                            ? 'border-[#34A853] bg-[#34A853]/10'
                                                            : 'border-border bg-secondary/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold tracking-wider uppercase">
                                                            Status LP2B
                                                        </span>
                                                        <Sprout
                                                            className={`size-4 ${
                                                                checkResult.lp2b
                                                                    .inside
                                                                    ? 'text-[#34A853]'
                                                                    : 'text-muted-foreground'
                                                            }`}
                                                        />
                                                    </div>
                                                    <div className="mt-2">
                                                        {checkResult.lp2b
                                                            .inside ? (
                                                            <Badge
                                                                variant="success"
                                                                className="gap-1"
                                                            >
                                                                <CheckCircle2 className="size-3" />
                                                                MASUK LP2B
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="secondary">
                                                                BUKAN LP2B
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        {checkResult.lp2b.inside
                                                            ? 'Titik koordinat berada di dalam kawasan Lahan Pertanian Pangan Berkelanjutan.'
                                                            : 'Titik koordinat berada di luar poligon LP2B aktif.'}
                                                    </p>
                                                </div>

                                                {/* LSD Status */}
                                                <div
                                                    className={`rounded-[8px] border p-3.5 ${
                                                        checkResult.lsd.inside
                                                            ? 'border-primary bg-primary/10'
                                                            : 'border-border bg-secondary/50'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs font-semibold tracking-wider uppercase">
                                                            Status LSD
                                                        </span>
                                                        <MapPinned
                                                            className={`size-4 ${
                                                                checkResult.lsd
                                                                    .inside
                                                                    ? 'text-primary'
                                                                    : 'text-muted-foreground'
                                                            }`}
                                                        />
                                                    </div>
                                                    <div className="mt-2">
                                                        {checkResult.lsd
                                                            .inside ? (
                                                            <Badge
                                                                variant="default"
                                                                className="gap-1"
                                                            >
                                                                <CheckCircle2 className="size-3" />
                                                                MASUK LSD
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="secondary">
                                                                BUKAN LSD
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        {checkResult.lsd.inside
                                                            ? 'Titik koordinat berada di dalam kawasan Lahan Sawah yang Dilindungi.'
                                                            : 'Titik koordinat berada di luar poligon Lahan Sawah yang Dilindungi.'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Administrative Location Details */}
                                            <div className="space-y-2 rounded-[8px] border border-border bg-secondary/40 p-3.5 text-xs">
                                                <div className="flex items-center justify-between border-b border-border pb-2">
                                                    <span className="text-muted-foreground">
                                                        Koordinat Uji (Lat, Lng)
                                                    </span>
                                                    <span className="font-mono font-semibold text-foreground">
                                                        {checkResult.coordinate.latitude.toFixed(
                                                            6,
                                                        )}
                                                        ,{' '}
                                                        {checkResult.coordinate.longitude.toFixed(
                                                            6,
                                                        )}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between border-b border-border pb-2">
                                                    <span className="text-muted-foreground">
                                                        Status Wilayah Indramayu
                                                    </span>
                                                    <span className="font-medium text-foreground">
                                                        {checkResult.in_indramayu
                                                            ? 'Di Dalam Kab. Indramayu'
                                                            : 'Di Luar Kab. Indramayu'}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between border-b border-border pb-2">
                                                    <span className="text-muted-foreground">
                                                        Kecamatan
                                                    </span>
                                                    <span className="font-semibold text-foreground">
                                                        {String(
                                                            checkResult
                                                                .kecamatan
                                                                ?.nmkec ??
                                                                checkResult.desa
                                                                    ?.KECAMATAN ??
                                                                '-',
                                                        )}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-between">
                                                    <span className="text-muted-foreground">
                                                        Desa / Kelurahan
                                                    </span>
                                                    <span className="font-semibold text-foreground">
                                                        {String(
                                                            checkResult.desa
                                                                ?.DESA ?? '-',
                                                        )}
                                                    </span>
                                                </div>

                                                {checkResult.desa?.Luas_Ha !==
                                                    undefined && (
                                                    <div className="flex items-center justify-between border-t border-border pt-2">
                                                        <span className="text-muted-foreground">
                                                            Luas Wilayah Desa
                                                        </span>
                                                        <span className="font-mono text-foreground">
                                                            {String(
                                                                checkResult.desa
                                                                    .Luas_Ha,
                                                            )}{' '}
                                                            Ha
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Metadata Peta Dasar & Layer Tahunan Card */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card p-3.5">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-[#FBBC05]/15 text-[#B06000] dark:text-[#FDD663]">
                                        <FileCode2 className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-foreground">
                                            Peta Dasar Kecamatan Indramayu
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                                            /peta/indramayu_kecamatan.json (31
                                            Kecamatan)
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 rounded-[8px] border border-border bg-card p-3.5">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-[#00BCD4]/15 text-[#00838F] dark:text-[#4DD0E1]">
                                        <FileCode2 className="size-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-foreground">
                                            Peta Dasar Desa Indramayu
                                        </p>
                                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                                            /peta/indramayu_desa.json (Batas
                                            Desa)
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Institutional GovTech Footer */}
                <footer className="mt-10 border-t border-white/10 bg-shell text-white">
                    <div className="h-1 w-full bg-gradient-to-r from-[#0A4785] via-[#2574C7] to-[#F59E0B]" />
                    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
                        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                            {/* Column 1: Brand & Description */}
                            <div className="space-y-4 md:col-span-7">
                                <div className="flex items-center gap-3">
                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-sm">
                                        <Layers
                                            className="size-4.5"
                                            strokeWidth={1.75}
                                        />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[15px] font-bold tracking-tight text-white">
                                                DKPP WebGIS Indramayu
                                            </span>
                                            <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-bold text-slate-900">
                                                LP2B &amp; LSD
                                            </span>
                                        </div>
                                        <p className="text-xs text-blue-200/80">
                                            Portal Geospasial Resmi Pemerintah
                                            Kab. Indramayu
                                        </p>
                                    </div>
                                </div>

                                <p className="max-w-lg text-xs leading-relaxed text-blue-100/80 sm:text-sm">
                                    Layanan keterbukaan informasi geospasial
                                    Dinas Ketahanan Pangan dan Pertanian untuk
                                    pengecekan mandiri titik koordinat Lahan
                                    Pertanian Pangan Berkelanjutan (LP2B) dan
                                    Lahan Sawah yang Dilindungi (LSD).
                                </p>

                                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100">
                                    <span className="size-1.5 rounded-full bg-emerald-400" />
                                    <span>
                                        WGS84 • EPSG:4326 • 31 Kecamatan
                                    </span>
                                </div>
                            </div>

                            {/* Column 2: Agency Glass Card */}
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
                                            Pemerintah Kabupaten Indramayu,
                                            Provinsi Jawa Barat
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 border-t border-white/10 pt-2.5 text-[11px] text-blue-200/80">
                                        <MapPin className="size-3.5 shrink-0 text-amber-300" />
                                        <span>
                                            Kabupaten Indramayu • Data Spasial
                                            Tahun {selectedYear}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Copyright Bar */}
                        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-5 text-xs text-blue-200/75 sm:flex-row">
                            <p>
                                &copy; {new Date().getFullYear()} Dinas
                                Ketahanan Pangan dan Pertanian Kabupaten
                                Indramayu. Hak cipta dilindungi.
                            </p>
                            <p className="text-blue-200/70">
                                Sistem Informasi Geospasial LP2B &amp; LSD
                            </p>
                        </div>
                    </div>
                </footer>

                <BackToTop />
            </div>
        </>
    );
}
