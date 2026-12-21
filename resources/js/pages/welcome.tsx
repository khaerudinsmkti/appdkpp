import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    Compass,
    Crosshair,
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
import { dashboard, login } from '@/routes';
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
                                <Link
                                    href={login()}
                                    className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/15"
                                >
                                    <LogIn className="size-3.5" />
                                    Masuk Admin
                                </Link>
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
                    <section className="animate-material-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                        {/* Top Header Bar: Title + Wilayah & Tahun Filters */}
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 md:flex-row md:items-center dark:border-border dark:bg-secondary/40">
                            <div className="flex items-center gap-2.5">
                                <span className="size-2 shrink-0 rounded-full bg-primary" />
                                <SlidersHorizontal className="size-4 text-primary" />
                                <h2 className="text-sm font-bold text-[#1E293B] dark:text-foreground">
                                    Filter Layer Peta
                                </h2>
                                <span className="rounded-full border border-blue-200 bg-[#EAF4FF] px-2.5 py-0.5 text-[11px] font-semibold text-primary dark:border-primary/30 dark:bg-primary/15">
                                    {[
                                        showLp2b,
                                        showLsd,
                                        showKecamatan,
                                        showDesa,
                                    ].filter(Boolean).length}{' '}
                                    / 4 Aktif
                                </span>
                            </div>

                            {/* Filter Kecamatan & Filter Tahun */}
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <Select
                                    value={selectedKecamatan}
                                    onValueChange={setSelectedKecamatan}
                                >
                                    <SelectTrigger
                                        aria-label="Filter Kecamatan"
                                        className="h-9 w-full rounded-xl border-slate-200 bg-white text-xs sm:w-[220px] dark:border-border dark:bg-card"
                                    >
                                        <Filter className="mr-1.5 size-3.5 shrink-0 text-slate-400" />
                                        <SelectValue placeholder="Pilih Kecamatan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">
                                            Semua Kecamatan (31 Kec)
                                        </SelectItem>
                                        {kecamatanOptions.map((kec) => (
                                            <SelectItem key={kec} value={kec}>
                                                Kec. {kec}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>

                                {availableYears.length > 0 && (
                                    <Select
                                        value={String(selectedYear)}
                                        onValueChange={(val) =>
                                            setSelectedYear(Number(val))
                                        }
                                    >
                                        <SelectTrigger
                                            aria-label="Filter Tahun Peta"
                                            className="h-9 w-full rounded-xl border-blue-200 bg-[#EAF4FF]/70 font-mono text-xs font-semibold text-primary sm:w-[135px] dark:border-primary/30 dark:bg-primary/15"
                                        >
                                            <Calendar className="mr-1.5 size-3.5 shrink-0 text-primary" />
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

                        {/* 4-Column Uniform Layer Toggle Grid */}
                        <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 lg:grid-cols-4">
                            {/* 1. Layer LP2B */}
                            <button
                                type="button"
                                onClick={() => setShowLp2b((prev) => !prev)}
                                aria-pressed={showLp2b}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                    showLp2b
                                        ? 'border-emerald-300 bg-emerald-50/75 shadow-2xs dark:border-emerald-500/40 dark:bg-emerald-500/12'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-border dark:bg-card dark:hover:bg-secondary/40'
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    {loadingLp2b ? (
                                        <Spinner className="size-3.5 shrink-0 text-emerald-600" />
                                    ) : (
                                        <span
                                            className={`size-2.5 shrink-0 rounded-full ${
                                                showLp2b
                                                    ? 'bg-emerald-600 ring-4 ring-emerald-500/20'
                                                    : 'bg-slate-300 dark:bg-slate-600'
                                            }`}
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <p
                                            className={`truncate text-xs font-bold ${
                                                showLp2b
                                                    ? 'text-emerald-900 dark:text-emerald-200'
                                                    : 'text-slate-600 dark:text-muted-foreground'
                                            }`}
                                        >
                                            Layer LP2B
                                        </p>
                                        <p className="truncate font-mono text-[10px] text-slate-500 dark:text-muted-foreground">
                                            {loadingLp2b &&
                                            loadingProgress?.type === 'LP2B'
                                                ? `Memuat ${loadingProgress.percent}%...`
                                                : `${activeLp2bMaps.length} Kec · ${totalLp2bPolygons} Poligon`}
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                        showLp2b
                                            ? 'justify-end bg-emerald-600'
                                            : 'justify-start bg-slate-200 dark:bg-slate-700'
                                    }`}
                                >
                                    <span className="size-4 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>

                            {/* 2. Layer LSD */}
                            <button
                                type="button"
                                onClick={() => setShowLsd((prev) => !prev)}
                                aria-pressed={showLsd}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                    showLsd
                                        ? 'border-blue-300 bg-[#EAF4FF]/75 shadow-2xs dark:border-primary/40 dark:bg-primary/15'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-border dark:bg-card dark:hover:bg-secondary/40'
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    {loadingLsd ? (
                                        <Spinner className="size-3.5 shrink-0 text-primary" />
                                    ) : (
                                        <span
                                            className={`size-2.5 shrink-0 rounded-full ${
                                                showLsd
                                                    ? 'bg-primary ring-4 ring-primary/20'
                                                    : 'bg-slate-300 dark:bg-slate-600'
                                            }`}
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <p
                                            className={`truncate text-xs font-bold ${
                                                showLsd
                                                    ? 'text-[#0B3B68] dark:text-blue-200'
                                                    : 'text-slate-600 dark:text-muted-foreground'
                                            }`}
                                        >
                                            Layer LSD
                                        </p>
                                        <p className="truncate font-mono text-[10px] text-slate-500 dark:text-muted-foreground">
                                            {loadingLsd &&
                                            loadingProgress?.type === 'LSD'
                                                ? `Memuat ${loadingProgress.percent}%...`
                                                : `${activeLsdMaps.length} Kec · ${totalLsdPolygons} Poligon`}
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                        showLsd
                                            ? 'justify-end bg-primary'
                                            : 'justify-start bg-slate-200 dark:bg-slate-700'
                                    }`}
                                >
                                    <span className="size-4 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>

                            {/* 3. Batas Kecamatan */}
                            <button
                                type="button"
                                onClick={() =>
                                    setShowKecamatan((prev) => !prev)
                                }
                                aria-pressed={showKecamatan}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                    showKecamatan
                                        ? 'border-amber-300 bg-[#FEF6D8]/75 shadow-2xs dark:border-amber-500/40 dark:bg-amber-500/12'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-border dark:bg-card dark:hover:bg-secondary/40'
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={`size-2.5 shrink-0 rounded-full ${
                                            showKecamatan
                                                ? 'bg-[#F59E0B] ring-4 ring-amber-500/20'
                                                : 'bg-slate-300 dark:bg-slate-600'
                                        }`}
                                    />
                                    <div className="min-w-0">
                                        <p
                                            className={`truncate text-xs font-bold ${
                                                showKecamatan
                                                    ? 'text-[#A16207] dark:text-amber-200'
                                                    : 'text-slate-600 dark:text-muted-foreground'
                                            }`}
                                        >
                                            Batas Kecamatan
                                        </p>
                                        <p className="truncate text-[10px] text-slate-500 dark:text-muted-foreground">
                                            31 Wilayah Administrasi
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                        showKecamatan
                                            ? 'justify-end bg-[#F59E0B]'
                                            : 'justify-start bg-slate-200 dark:bg-slate-700'
                                    }`}
                                >
                                    <span className="size-4 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>

                            {/* 4. Batas Desa */}
                            <button
                                type="button"
                                onClick={() => setShowDesa((prev) => !prev)}
                                aria-pressed={showDesa}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                                    showDesa
                                        ? 'border-cyan-300 bg-[#E2F7FC]/75 shadow-2xs dark:border-cyan-500/40 dark:bg-cyan-500/12'
                                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-border dark:bg-card dark:hover:bg-secondary/40'
                                }`}
                            >
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span
                                        className={`size-2.5 shrink-0 rounded-full ${
                                            showDesa
                                                ? 'bg-[#0E8A9E] ring-4 ring-cyan-500/20'
                                                : 'bg-slate-300 dark:bg-slate-600'
                                        }`}
                                    />
                                    <div className="min-w-0">
                                        <p
                                            className={`truncate text-xs font-bold ${
                                                showDesa
                                                    ? 'text-[#0E8A9E] dark:text-cyan-200'
                                                    : 'text-slate-600 dark:text-muted-foreground'
                                            }`}
                                        >
                                            Batas Desa
                                        </p>
                                        <p className="truncate text-[10px] text-slate-500 dark:text-muted-foreground">
                                            Batas Desa / Kelurahan
                                        </p>
                                    </div>
                                </div>
                                <span
                                    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                                        showDesa
                                            ? 'justify-end bg-[#0E8A9E]'
                                            : 'justify-start bg-slate-200 dark:bg-slate-700'
                                    }`}
                                >
                                    <span className="size-4 rounded-full bg-white shadow-xs" />
                                </span>
                            </button>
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
                        className="grid scroll-mt-20 grid-cols-1 items-stretch gap-6 lg:grid-cols-12"
                    >
                        {/* Left Column (6 cols): Pengecekan Mandiri Koordinat LP2B & LSD */}
                        <div className="flex flex-col lg:col-span-6">
                            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                                {/* Card Header */}
                                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-border dark:bg-secondary/40">
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-200/80 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15">
                                            <Crosshair
                                                className="size-5"
                                                strokeWidth={1.75}
                                            />
                                        </div>
                                        <div>
                                            <h2 className="text-sm font-bold text-[#1E293B] sm:text-base dark:text-foreground">
                                                Cek Mandiri Titik Koordinat
                                            </h2>
                                            <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                                Input koordinat manual atau baca
                                                otomatis dari GPS perangkat
                                            </p>
                                        </div>
                                    </div>
                                    <Badge
                                        variant="default"
                                        className="shrink-0 font-mono text-[10px]"
                                    >
                                        WGS84
                                    </Badge>
                                </div>

                                <div className="flex flex-1 flex-col justify-between space-y-5 p-5">
                                    {/* Automatic Mobile / Device GPS Card (Cyan GovTech Tint) */}
                                    <div className="rounded-2xl border border-cyan-200/80 bg-gradient-to-br from-[#E2F7FC] via-[#EDF9FD] to-[#F7FCFE] p-4 dark:border-cyan-500/25 dark:from-cyan-950/45 dark:via-cyan-950/25 dark:to-slate-900/50">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-1">
                                                <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                                                    Deteksi Otomatis Lokasi
                                                    Perangkat (GPS HP)
                                                </p>
                                                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                                    Gunakan sensor GPS ponsel
                                                    Anda untuk membaca titik
                                                    koordinat lahan saat ini.
                                                </p>
                                            </div>
                                            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/15 text-[#0E8A9E] dark:text-cyan-300">
                                                <Navigation
                                                    className="size-4"
                                                    strokeWidth={1.75}
                                                />
                                            </div>
                                        </div>
                                        <Button
                                            type="button"
                                            onClick={handleDetectDeviceGps}
                                            disabled={gpsLoading}
                                            className="mt-3.5 w-full gap-2 rounded-xl bg-[#0E8A9E] text-white shadow-xs hover:bg-[#0B7385]"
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
                                            <p className="mt-2 font-mono text-[11px] font-semibold text-[#0E8A9E] dark:text-cyan-300">
                                                Akurasi GPS perangkat: ±
                                                {gpsAccuracyMeters} meter
                                            </p>
                                        )}
                                    </div>

                                    {/* Manual Coordinate Form */}
                                    <form
                                        onSubmit={handleManualCheckSubmit}
                                        className="space-y-4"
                                    >
                                        <div className="grid gap-1.5">
                                            <Label
                                                htmlFor="quick-paste"
                                                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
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

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="grid gap-1.5">
                                                <Label
                                                    htmlFor="input-latitude"
                                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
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
                                                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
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

                                        {/* Quick Sample Coordinate Pills */}
                                        <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-border dark:bg-secondary/40">
                                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-muted-foreground">
                                                Contoh Titik Uji Cepat (Kab.
                                                Indramayu):
                                            </span>
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleMapClickCoordinate(
                                                            -6.4945,
                                                            107.9212,
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-full border border-blue-200 bg-[#EAF4FF]/70 px-3 py-1 font-mono text-[11px] font-semibold text-primary transition hover:bg-[#EAF4FF] dark:border-primary/30 dark:bg-primary/15"
                                                >
                                                    Sampel LP2B &amp; LSD
                                                    (-6.4945, 107.9212)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleMapClickCoordinate(
                                                            -6.3373,
                                                            108.3258,
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-[11px] font-medium text-slate-700 transition hover:border-blue-200 hover:bg-[#EAF4FF]/60 hover:text-primary dark:border-border dark:bg-card dark:text-slate-300"
                                                >
                                                    Pusat Indramayu (-6.3373,
                                                    108.3258)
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
                                            className="h-11 w-full gap-2 rounded-xl"
                                            disabled={checkingCoordinate}
                                        >
                                            {checkingCoordinate ? (
                                                <Spinner />
                                            ) : (
                                                <Search className="size-4" />
                                            )}
                                            Cek Status Kawasan LP2B &amp; LSD
                                        </Button>
                                    </form>
                                </div>
                            </div>
                        </div>

                        {/* Right Column (6 cols): Hasil Pengecekan Status Kawasan */}
                        <div className="flex flex-col lg:col-span-6">
                            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card">
                                {/* Card Header */}
                                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-border dark:bg-secondary/40">
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-blue-200/80 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15">
                                            <ShieldCheck
                                                className="size-5"
                                                strokeWidth={1.75}
                                            />
                                        </div>
                                        <div>
                                            <h2 className="text-sm font-bold text-[#1E293B] sm:text-base dark:text-foreground">
                                                Hasil Pengecekan Status Kawasan
                                            </h2>
                                            <p className="text-xs text-slate-500 dark:text-muted-foreground">
                                                Verifikasi spasial terhadap
                                                poligon LP2B &amp; LSD resmi
                                            </p>
                                        </div>
                                    </div>
                                    <Badge
                                        variant={
                                            checkResult ? 'default' : 'outline'
                                        }
                                        className="shrink-0 font-mono text-[10px]"
                                    >
                                        {checkResult
                                            ? `Tahun ${checkResult.year}`
                                            : `Peta ${selectedYear}`}
                                    </Badge>
                                </div>

                                <div className="flex flex-1 flex-col p-5">
                                    {!checkResult ? (
                                        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center dark:border-border dark:bg-secondary/30">
                                            <div className="mb-4 flex size-14 items-center justify-center rounded-2xl border border-blue-200/80 bg-[#EAF4FF] text-primary dark:border-primary/30 dark:bg-primary/15">
                                                <MapPin
                                                    className="size-7"
                                                    strokeWidth={1.75}
                                                />
                                            </div>
                                            <h3 className="text-base font-bold text-[#0F172A] dark:text-foreground">
                                                Belum Ada Titik yang Diperiksa
                                            </h3>
                                            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-muted-foreground">
                                                Masukkan koordinat Latitude
                                                &amp; Longitude di samping,
                                                tekan tombol GPS HP, atau klik
                                                langsung pada peta di atas untuk
                                                melihat status kawasan LP2B dan
                                                LSD.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="flex flex-1 flex-col justify-between gap-4">
                                            {/* Status LP2B & LSD Dual Tinted Cards */}
                                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                                {/* LP2B Status Card */}
                                                <div
                                                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                                                        checkResult.lp2b.inside
                                                            ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-[#F2FDF7] to-white dark:border-emerald-500/35 dark:from-emerald-950/45 dark:to-slate-900/50'
                                                            : 'border-slate-200 bg-slate-50/70 dark:border-border dark:bg-secondary/40'
                                                    }`}
                                                >
                                                    <div>
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-muted-foreground">
                                                                Status LP2B
                                                            </span>
                                                            <span
                                                                className={`flex size-8 items-center justify-center rounded-lg ${
                                                                    checkResult
                                                                        .lp2b
                                                                        .inside
                                                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                                        : 'bg-slate-200/70 text-slate-400 dark:bg-slate-800'
                                                                }`}
                                                            >
                                                                <Sprout className="size-4" />
                                                            </span>
                                                        </div>
                                                        <div className="mt-3">
                                                            {checkResult.lp2b
                                                                .inside ? (
                                                                <Badge
                                                                    variant="success"
                                                                    className="gap-1.5 px-3 py-1 text-xs"
                                                                >
                                                                    <CheckCircle2 className="size-3.5" />
                                                                    MASUK LP2B
                                                                </Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="px-3 py-1 text-xs"
                                                                >
                                                                    BUKAN LP2B
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-muted-foreground">
                                                        {checkResult.lp2b.inside
                                                            ? 'Titik berada di dalam kawasan Lahan Pertanian Pangan Berkelanjutan.'
                                                            : 'Titik berada di luar poligon LP2B aktif.'}
                                                    </p>
                                                </div>

                                                {/* LSD Status Card */}
                                                <div
                                                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                                                        checkResult.lsd.inside
                                                            ? 'border-blue-200 bg-gradient-to-br from-[#EAF4FF] via-[#F2F8FF] to-white dark:border-primary/40 dark:from-blue-950/45 dark:to-slate-900/50'
                                                            : 'border-slate-200 bg-slate-50/70 dark:border-border dark:bg-secondary/40'
                                                    }`}
                                                >
                                                    <div>
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-muted-foreground">
                                                                Status LSD
                                                            </span>
                                                            <span
                                                                className={`flex size-8 items-center justify-center rounded-lg ${
                                                                    checkResult
                                                                        .lsd
                                                                        .inside
                                                                        ? 'bg-primary/15 text-primary'
                                                                        : 'bg-slate-200/70 text-slate-400 dark:bg-slate-800'
                                                                }`}
                                                            >
                                                                <MapPinned className="size-4" />
                                                            </span>
                                                        </div>
                                                        <div className="mt-3">
                                                            {checkResult.lsd
                                                                .inside ? (
                                                                <Badge
                                                                    variant="default"
                                                                    className="gap-1.5 px-3 py-1 text-xs"
                                                                >
                                                                    <CheckCircle2 className="size-3.5" />
                                                                    MASUK LSD
                                                                </Badge>
                                                            ) : (
                                                                <Badge
                                                                    variant="secondary"
                                                                    className="px-3 py-1 text-xs"
                                                                >
                                                                    BUKAN LSD
                                                                </Badge>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-muted-foreground">
                                                        {checkResult.lsd.inside
                                                            ? 'Titik berada di dalam kawasan Lahan Sawah yang Dilindungi.'
                                                            : 'Titik berada di luar poligon Lahan Sawah yang Dilindungi.'}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Administrative Location Details */}
                                            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60 dark:border-border dark:bg-secondary/35">
                                                <div className="border-b border-slate-200 bg-white/70 px-4 py-2.5 dark:border-border dark:bg-card/50">
                                                    <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-muted-foreground">
                                                        Rincian Lokasi
                                                        Administratif
                                                    </span>
                                                </div>
                                                <div className="divide-y divide-slate-200/80 px-4 text-xs dark:divide-border">
                                                    <div className="flex items-center justify-between gap-3 py-2.5">
                                                        <span className="text-slate-500 dark:text-muted-foreground">
                                                            Koordinat Uji (Lat,
                                                            Lng)
                                                        </span>
                                                        <span className="font-mono font-bold text-[#0F172A] dark:text-foreground">
                                                            {checkResult.coordinate.latitude.toFixed(
                                                                6,
                                                            )}
                                                            ,{' '}
                                                            {checkResult.coordinate.longitude.toFixed(
                                                                6,
                                                            )}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center justify-between gap-3 py-2.5">
                                                        <span className="text-slate-500 dark:text-muted-foreground">
                                                            Wilayah Administrasi
                                                        </span>
                                                        <Badge
                                                            variant={
                                                                checkResult.in_indramayu
                                                                    ? 'success'
                                                                    : 'secondary'
                                                            }
                                                            className="text-[11px]"
                                                        >
                                                            {checkResult.in_indramayu
                                                                ? 'Di Dalam Kab. Indramayu'
                                                                : 'Di Luar Kab. Indramayu'}
                                                        </Badge>
                                                    </div>

                                                    <div className="flex items-center justify-between gap-3 py-2.5">
                                                        <span className="text-slate-500 dark:text-muted-foreground">
                                                            Kecamatan
                                                        </span>
                                                        <span className="font-bold text-[#0F172A] dark:text-foreground">
                                                            {String(
                                                                checkResult
                                                                    .kecamatan
                                                                    ?.nmkec ??
                                                                    checkResult
                                                                        .desa
                                                                        ?.KECAMATAN ??
                                                                    '-',
                                                            )}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center justify-between gap-3 py-2.5">
                                                        <span className="text-slate-500 dark:text-muted-foreground">
                                                            Desa / Kelurahan
                                                        </span>
                                                        <span className="font-bold text-[#0F172A] dark:text-foreground">
                                                            {String(
                                                                checkResult.desa
                                                                    ?.DESA ??
                                                                    '-',
                                                            )}
                                                        </span>
                                                    </div>

                                                    {checkResult.desa
                                                        ?.Luas_Ha !==
                                                        undefined && (
                                                        <div className="flex items-center justify-between gap-3 py-2.5">
                                                            <span className="text-slate-500 dark:text-muted-foreground">
                                                                Luas Wilayah
                                                                Desa
                                                            </span>
                                                            <span className="font-mono font-bold text-[#0F172A] dark:text-foreground">
                                                                {String(
                                                                    checkResult
                                                                        .desa
                                                                        .Luas_Ha,
                                                                )}{' '}
                                                                Ha
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Disclaimer / Official Verification Notice */}
                                    <div
                                        role="note"
                                        className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200/90 bg-gradient-to-br from-[#FEF6D8] via-[#FEF9E7] to-[#FFFDF5] p-3.5 text-xs leading-relaxed text-[#92400E] dark:border-amber-500/30 dark:from-amber-950/45 dark:via-amber-950/25 dark:to-slate-900/50 dark:text-amber-200"
                                    >
                                        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-500/15 text-[#A16207] dark:text-amber-300">
                                            <AlertTriangle
                                                className="size-4"
                                                strokeWidth={1.75}
                                            />
                                        </span>
                                        <div className="space-y-0.5">
                                            <p className="font-bold text-[#78350F] dark:text-amber-200">
                                                Perhatian — Informasi Indikatif
                                            </p>
                                            <p>
                                                Hasil pengecekan mandiri ini
                                                bersifat indikatif dan belum
                                                tentu akurat 100%. Untuk hasil
                                                verifikasi yang resmi dan
                                                akurat, silakan menghubungi{' '}
                                                <strong className="font-semibold text-[#78350F] dark:text-amber-100">
                                                    Dinas Ketahanan Pangan dan
                                                    Pertanian Kab. Indramayu
                                                    Bidang Tanaman Pangan
                                                </strong>
                                                .
                                            </p>
                                        </div>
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
