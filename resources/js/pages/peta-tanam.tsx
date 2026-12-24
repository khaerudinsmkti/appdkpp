import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Droplets,
    FileDown,
    Layers,
    MapPin,
    RotateCcw,
    Search,
    Sprout,
    Wheat,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import PublicLayout from '@/layouts/public-layout';

interface CommodityItem {
    id: number;
    name: string;
    slug: string;
    harvest_days: number;
    default_productivity_ton_ha: number;
}

interface VillageReport {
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
    estimated_production_ton: number;
    notes: string | null;
}

interface PetaTanamProps {
    reports: VillageReport[];
    commodities: CommodityItem[];
    kecamatanList: string[];
    villagesByKecamatan: Record<string, Array<{ desa: string; luas_ha: number }>>;
    totalVillages: number;
    totalKecamatan?: number;
    availableYears: number[];
    filters: {
        year: number;
        season: string;
        commodity_id: number | null;
        kecamatan: string;
    };
    todayDate: string;
}

type MapMode = 'harvest' | 'drought' | 'puso';
type MapLevel = 'desa' | 'kecamatan';
type PhaseKey =
    | 'all'
    | 'belum_tanam'
    | 'vegetatif'
    | 'generatif'
    | 'menjelang_panen'
    | 'siap_panen'
    | 'panen_raya'
    | 'pasca_panen';

interface SelectedAreaInfo {
    level: MapLevel;
    kecamatan: string;
    desa: string | null;
    wilayahHa: number | null;
    inheritedFromKecamatan?: boolean;
    reports: VillageReport[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LeafletAny = any;

function normalizeKey(kec: string, desa: string): string {
    return `${kec.trim().toUpperCase()}|${desa.trim().toUpperCase()}`;
}

function diffDays(targetDateStr: string, refDateStr: string): number {
    const t = new Date(`${targetDateStr}T00:00:00`).getTime();
    const r = new Date(`${refDateStr}T00:00:00`).getTime();
    return Math.round((t - r) / (1000 * 60 * 60 * 24));
}

function addMonthsToIso(baseDateStr: string, months: number): string {
    const d = new Date(`${baseDateStr}T00:00:00`);
    d.setMonth(d.getMonth() + months);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatDateId(dateStr: string): string {
    if (!dateStr) return '-';
    const d = new Date(`${dateStr}T00:00:00`);
    return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function formatNumber(n: number, decimals = 1): string {
    return n.toLocaleString('id-ID', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });
}

function getHarvestPhase(daysLeft: number | null): {
    key: Exclude<PhaseKey, 'all'>;
    label: string;
    shortLabel: string;
    color: string;
    badgeClass: string;
} {
    if (daysLeft === null) {
        return {
            key: 'belum_tanam',
            label: 'Belum Tanam / Bera',
            shortLabel: 'Belum Tanam',
            color: '#CBD5E1',
            badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        };
    }
    if (daysLeft < -21) {
        return {
            key: 'pasca_panen',
            label: 'Pasca Panen',
            shortLabel: 'Pasca Panen',
            color: '#94A3B8',
            badgeClass: 'bg-slate-200 text-slate-700 border-slate-300',
        };
    }
    if (daysLeft <= 0) {
        return {
            key: 'panen_raya',
            label: 'Masa Panen Raya',
            shortLabel: 'Panen Raya',
            color: '#EA580C',
            badgeClass: 'bg-orange-100 text-orange-800 border-orange-300',
        };
    }
    if (daysLeft <= 14) {
        return {
            key: 'siap_panen',
            label: 'Siap Panen (≤ 14 Hari)',
            shortLabel: 'Siap Panen',
            color: '#F59E0B',
            badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
        };
    }
    if (daysLeft <= 30) {
        return {
            key: 'menjelang_panen',
            label: 'Menjelang Panen (15–30 Hari)',
            shortLabel: 'Menjelang Panen',
            color: '#FACC15',
            badgeClass: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        };
    }
    if (daysLeft <= 60) {
        return {
            key: 'generatif',
            label: 'Fase Generatif (31–60 Hari)',
            shortLabel: 'Generatif',
            color: '#16A34A',
            badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
        };
    }
    return {
        key: 'vegetatif',
        label: 'Fase Vegetatif (> 60 Hari)',
        shortLabel: 'Vegetatif',
        color: '#86EFAC',
        badgeClass: 'bg-green-100 text-green-800 border-green-300',
    };
}

function getDroughtColor(ha: number): string {
    if (ha <= 0) return '#E2E8F0';
    if (ha < 20) return '#FDE68A';
    if (ha < 50) return '#FB923C';
    return '#DC2626';
}

function getPusoColor(ha: number): string {
    if (ha <= 0) return '#E2E8F0';
    if (ha < 10) return '#FDA4AF';
    if (ha < 25) return '#F43F5E';
    return '#9F1239';
}

export default function PetaTanam({
    reports,
    commodities,
    kecamatanList,
    villagesByKecamatan,
    totalVillages,
    totalKecamatan = 31,
    availableYears,
    filters,
    todayDate,
}: PetaTanamProps) {
    const [mapMode, setMapMode] = useState<MapMode>('harvest');
    const [mapLevel, setMapLevel] = useState<MapLevel>('desa');
    const [phaseFilter, setPhaseFilter] = useState<PhaseKey>('all');
    const [simulationDate, setSimulationDate] = useState<string>(todayDate);
    const [showKecBorder, setShowKecBorder] = useState<boolean>(true);
    const [searchText, setSearchText] = useState<string>('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [perPage, setPerPage] = useState<number>(15);
    const [selectedArea, setSelectedArea] = useState<SelectedAreaInfo | null>(
        null,
    );
    const [expandedReportId, setExpandedReportId] = useState<number | null>(
        null,
    );
    const [mapLoading, setMapLoading] = useState<boolean>(true);
    const [mapReady, setMapReady] = useState<boolean>(false);
    const [mapError, setMapError] = useState<string | null>(null);

    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<LeafletAny>(null);
    const desaLayerRef = useRef<LeafletAny>(null);
    const kecBorderLayerRef = useRef<LeafletAny>(null);
    const kecInteractiveLayerRef = useRef<LeafletAny>(null);
    const featureLayersByKeyRef = useRef<Map<string, LeafletAny>>(new Map());
    const kecLayersByKeyRef = useRef<Map<string, LeafletAny>>(new Map());

    // Group desa-level reports by KECAMATAN|DESA and kecamatan-level reports by KECAMATAN
    const { reportsByVillage, kecamatanDirectReports, reportsByKecamatan } =
        useMemo(() => {
            const byVillage = new Map<string, VillageReport[]>();
            const kecDirect = new Map<string, VillageReport[]>();
            const byKec = new Map<string, VillageReport[]>();

            for (const r of reports) {
                const kecKey = r.kecamatan.trim().toUpperCase();
                if (r.scope_level === 'kecamatan' || !r.desa) {
                    const dl = kecDirect.get(kecKey) ?? [];
                    dl.push(r);
                    kecDirect.set(kecKey, dl);
                } else {
                    const vKey = normalizeKey(r.kecamatan, r.desa);
                    const vl = byVillage.get(vKey) ?? [];
                    vl.push(r);
                    byVillage.set(vKey, vl);
                }
            }

            // Build anti-double-counting per-kecamatan aggregation:
            // If desa-level reports exist for (kec, commodity, year, season), use those;
            // otherwise include kecamatan-level reports.
            const desaBuckets = new Set<string>();
            for (const r of reports) {
                if (r.scope_level === 'desa' && r.desa) {
                    const kecKey = r.kecamatan.trim().toUpperCase();
                    desaBuckets.add(
                        `${kecKey}|${r.commodity_id}|${r.season_year}|${r.season_type}`,
                    );
                    const list = byKec.get(kecKey) ?? [];
                    list.push(r);
                    byKec.set(kecKey, list);
                }
            }
            for (const r of reports) {
                if (r.scope_level === 'kecamatan' || !r.desa) {
                    const kecKey = r.kecamatan.trim().toUpperCase();
                    const bucket = `${kecKey}|${r.commodity_id}|${r.season_year}|${r.season_type}`;
                    if (!desaBuckets.has(bucket)) {
                        const list = byKec.get(kecKey) ?? [];
                        list.push(r);
                        byKec.set(kecKey, list);
                    }
                }
            }

            return {
                reportsByVillage: byVillage,
                kecamatanDirectReports: kecDirect,
                reportsByKecamatan: byKec,
            };
        }, [reports]);

    // Compute aggregated KPI metrics (anti-double-counting)
    const kpi = useMemo(() => {
        let totalPlanting = 0;
        let readyHarvestHa = 0;
        let totalDrought = 0;
        let totalPuso = 0;
        let totalProduction = 0;

        const seenReadyDesa = new Set<string>();
        const seenDroughtDesa = new Set<string>();
        const seenPusoDesa = new Set<string>();
        const activeKecamatan = new Set<string>();

        for (const [kecKey, list] of reportsByKecamatan.entries()) {
            activeKecamatan.add(kecKey);
            for (const r of list) {
                const areaKey =
                    r.scope_level === 'kecamatan' || !r.desa
                        ? `KEC:${kecKey}`
                        : normalizeKey(r.kecamatan, r.desa);

                totalPlanting += r.planting_area_ha;
                totalDrought += r.drought_area_ha;
                totalPuso += r.puso_area_ha;
                totalProduction += r.estimated_production_ton;

                const daysLeft = diffDays(
                    r.expected_harvest_date,
                    simulationDate,
                );
                if (daysLeft <= 14 && daysLeft >= -21) {
                    readyHarvestHa += r.planting_area_ha;
                    seenReadyDesa.add(areaKey);
                }
                if (r.drought_area_ha > 0) {
                    seenDroughtDesa.add(areaKey);
                }
                if (r.puso_area_ha > 0) {
                    seenPusoDesa.add(areaKey);
                }
            }
        }

        return {
            plantedVillages: reportsByVillage.size,
            plantedKecamatan: activeKecamatan.size,
            totalPlanting,
            readyHarvestHa,
            readyHarvestCount: seenReadyDesa.size,
            totalDrought,
            droughtCount: seenDroughtDesa.size,
            totalPuso,
            pusoCount: seenPusoDesa.size,
            totalProduction,
        };
    }, [reportsByKecamatan, reportsByVillage, simulationDate]);

    const applyServerFilter = (next: Partial<PetaTanamProps['filters']>) => {
        const merged = { ...filters, ...next };
        router.get(
            '/peta-tanam',
            {
                year: merged.year,
                season: merged.season,
                commodity_id: merged.commodity_id ?? undefined,
                kecamatan:
                    merged.kecamatan && merged.kecamatan !== 'ALL'
                        ? merged.kecamatan
                        : undefined,
            },
            { preserveScroll: true, preserveState: true },
        );
    };

    // Helper to compute style from a list of reports
    const computeStyleFromReports = (
        list: VillageReport[],
        kec: string,
        isKecamatanLevel = false,
    ) => {
        if (
            filters.kecamatan !== 'ALL' &&
            kec.trim().toUpperCase() !== filters.kecamatan
        ) {
            return {
                fillColor: '#F1F5F9',
                fillOpacity: 0.25,
                color: '#CBD5E1',
                weight: 0.5,
            };
        }

        if (mapMode === 'harvest') {
            if (list.length === 0) {
                if (phaseFilter === 'belum_tanam') {
                    return {
                        fillColor: '#64748B',
                        fillOpacity: 0.76,
                        color: '#0F172A',
                        weight: isKecamatanLevel ? 1.8 : 1.15,
                    };
                }
                if (phaseFilter !== 'all') {
                    return {
                        fillColor: '#F1F5F9',
                        fillOpacity: 0.2,
                        color: '#CBD5E1',
                        weight: 0.5,
                    };
                }
                return {
                    fillColor: '#CBD5E1',
                    fillOpacity: 0.5,
                    color: isKecamatanLevel ? '#334155' : '#64748B',
                    weight: isKecamatanLevel ? 1.4 : 0.8,
                };
            }
            const nearest = [...list].sort(
                (a, b) =>
                    Math.abs(diffDays(a.expected_harvest_date, simulationDate)) -
                    Math.abs(diffDays(b.expected_harvest_date, simulationDate)),
            )[0];
            const daysLeft = diffDays(
                nearest.expected_harvest_date,
                simulationDate,
            );
            const phase = getHarvestPhase(daysLeft);

            if (phaseFilter !== 'all' && phase.key !== phaseFilter) {
                return {
                    fillColor: '#F1F5F9',
                    fillOpacity: 0.2,
                    color: '#CBD5E1',
                    weight: 0.5,
                };
            }

            return {
                fillColor: phase.color,
                fillOpacity: phaseFilter !== 'all' ? 0.86 : 0.78,
                color: phaseFilter !== 'all' ? '#0F172A' : '#1E293B',
                weight: isKecamatanLevel
                    ? phaseFilter !== 'all'
                        ? 1.9
                        : 1.5
                    : phaseFilter !== 'all'
                      ? 1.2
                      : 0.85,
            };
        }

        if (mapMode === 'drought') {
            const totalHa = list.reduce((s, r) => s + r.drought_area_ha, 0);
            const scaledHa = isKecamatanLevel ? totalHa / 4 : totalHa;
            return {
                fillColor: getDroughtColor(scaledHa),
                fillOpacity: totalHa > 0 ? 0.82 : 0.45,
                color: totalHa > 0 ? '#7C2D12' : '#94A3B8',
                weight: totalHa > 0 ? (isKecamatanLevel ? 1.6 : 1.1) : 0.7,
            };
        }

        const totalPuso = list.reduce((s, r) => s + r.puso_area_ha, 0);
        const scaledPuso = isKecamatanLevel ? totalPuso / 4 : totalPuso;
        return {
            fillColor: getPusoColor(scaledPuso),
            fillOpacity: totalPuso > 0 ? 0.85 : 0.45,
            color: totalPuso > 0 ? '#881337' : '#94A3B8',
            weight: totalPuso > 0 ? (isKecamatanLevel ? 1.6 : 1.1) : 0.7,
        };
    };

    const getVillageReportsEffective = (
        kec: string,
        desa: string,
    ): { list: VillageReport[]; inherited: boolean } => {
        const key = normalizeKey(kec, desa);
        const direct = reportsByVillage.get(key) ?? [];
        if (direct.length > 0) {
            return { list: direct, inherited: false };
        }
        const kecKey = kec.trim().toUpperCase();
        const fallback = kecamatanDirectReports.get(kecKey) ?? [];
        return { list: fallback, inherited: fallback.length > 0 };
    };

    // Initialize Leaflet Map once
    useEffect(() => {
        let cancelled = false;
        let retryTimer: ReturnType<typeof setTimeout> | null = null;

        const initMap = async () => {
            const L = (window as unknown as { L?: LeafletAny }).L;
            if (!L || !mapContainerRef.current) {
                retryTimer = setTimeout(initMap, 120);
                return;
            }

            if (mapInstanceRef.current) return;

            const map = L.map(mapContainerRef.current, {
                center: [-6.43, 108.18],
                zoom: 11,
                zoomControl: true,
                scrollWheelZoom: true,
                zoomSnap: 0.25,
                zoomDelta: 0.25,
                wheelPxPerZoomLevel: 180,
                wheelDebounceTime: 60,
                zoomAnimation: true,
                preferCanvas: true,
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
                maxZoom: 18,
            }).addTo(map);

            mapInstanceRef.current = map;

            try {
                const [desaRes, kecRes] = await Promise.all([
                    fetch('/peta/indramayu_desa.json'),
                    fetch('/peta/indramayu_kecamatan.json'),
                ]);

                if (!desaRes.ok) {
                    throw new Error('Gagal memuat peta batas desa Indramayu.');
                }

                const desaJson = await desaRes.json();
                const kecJson = kecRes.ok ? await kecRes.json() : null;
                if (cancelled) return;

                const featureMap = new Map<string, LeafletAny>();

                const desaLayer = L.geoJSON(desaJson, {
                    style: (feature: LeafletAny) => {
                        const props = feature?.properties ?? {};
                        const kec = String(props.KECAMATAN ?? '');
                        const desa = String(props.DESA ?? '');
                        const { list } = getVillageReportsEffective(kec, desa);
                        return computeStyleFromReports(list, kec, false);
                    },
                    onEachFeature: (feature: LeafletAny, layer: LeafletAny) => {
                        const props = feature?.properties ?? {};
                        const kec = String(props.KECAMATAN ?? '');
                        const desa = String(props.DESA ?? '');
                        const key = normalizeKey(kec, desa);
                        featureMap.set(key, layer);
                    },
                }).addTo(map);

                desaLayerRef.current = desaLayer;
                featureLayersByKeyRef.current = featureMap;

                if (kecJson) {
                    const kecBorderLayer = L.geoJSON(kecJson, {
                        interactive: false,
                        style: {
                            color: '#0B3B68',
                            weight: 1.8,
                            opacity: 0.75,
                            fillOpacity: 0,
                            dashArray: '4 3',
                        },
                    }).addTo(map);
                    kecBorderLayerRef.current = kecBorderLayer;

                    const kecMap = new Map<string, LeafletAny>();
                    const kecInteractive = L.geoJSON(kecJson, {
                        style: (feature: LeafletAny) => {
                            const props = feature?.properties ?? {};
                            const kec = String(
                                props.nmkec ?? props.KECAMATAN ?? '',
                            )
                                .trim()
                                .toUpperCase();
                            const list = reportsByKecamatan.get(kec) ?? [];
                            return computeStyleFromReports(list, kec, true);
                        },
                        onEachFeature: (
                            feature: LeafletAny,
                            layer: LeafletAny,
                        ) => {
                            const props = feature?.properties ?? {};
                            const kec = String(
                                props.nmkec ?? props.KECAMATAN ?? '',
                            )
                                .trim()
                                .toUpperCase();
                            if (kec) kecMap.set(kec, layer);
                        },
                    });
                    kecInteractiveLayerRef.current = kecInteractive;
                    kecLayersByKeyRef.current = kecMap;
                }

                if (desaLayer.getBounds().isValid()) {
                    map.fitBounds(desaLayer.getBounds(), { padding: [16, 16] });
                }

                setMapReady(true);
                setMapLoading(false);
            } catch (err) {
                if (!cancelled) {
                    setMapError(
                        err instanceof Error
                            ? err.message
                            : 'Gagal memuat file GeoJSON desa.',
                    );
                    setMapLoading(false);
                }
            }
        };

        void initMap();

        return () => {
            cancelled = true;
            if (retryTimer) clearTimeout(retryTimer);
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Switch active map layer between Desa (317) and Kecamatan (31)
    useEffect(() => {
        const map = mapInstanceRef.current;
        const desaLayer = desaLayerRef.current;
        const kecBorder = kecBorderLayerRef.current;
        const kecInteractive = kecInteractiveLayerRef.current;
        if (!map || !mapReady) return;

        if (mapLevel === 'desa') {
            if (kecInteractive && map.hasLayer(kecInteractive)) {
                map.removeLayer(kecInteractive);
            }
            if (desaLayer && !map.hasLayer(desaLayer)) {
                desaLayer.addTo(map);
            }
            if (kecBorder) {
                if (showKecBorder && !map.hasLayer(kecBorder)) {
                    kecBorder.addTo(map);
                } else if (!showKecBorder && map.hasLayer(kecBorder)) {
                    map.removeLayer(kecBorder);
                }
            }
        } else {
            if (desaLayer && map.hasLayer(desaLayer)) {
                map.removeLayer(desaLayer);
            }
            if (kecBorder && map.hasLayer(kecBorder)) {
                map.removeLayer(kecBorder);
            }
            if (kecInteractive && !map.hasLayer(kecInteractive)) {
                kecInteractive.addTo(map);
            }
        }
    }, [mapReady, mapLevel, showKecBorder]);

    // Re-style polygons & tooltips whenever mapLevel, mapMode, simulationDate, reports, or filters change
    useEffect(() => {
        const desaLayer = desaLayerRef.current;
        const kecInteractive = kecInteractiveLayerRef.current;
        const map = mapInstanceRef.current;
        const L = (window as unknown as { L?: LeafletAny }).L;
        if (!mapReady || !map || !L) return;

        const matchingBounds = L.latLngBounds([]);

        const buildStatusLine = (list: VillageReport[], inherited = false) => {
            if (list.length === 0) return 'Belum ada data tanam';
            const totalTanam = list.reduce(
                (s, r) => s + r.planting_area_ha,
                0,
            );
            const totalKering = list.reduce(
                (s, r) => s + r.drought_area_ha,
                0,
            );
            const totalPuso = list.reduce((s, r) => s + r.puso_area_ha, 0);
            const nearest = [...list].sort(
                (a, b) =>
                    Math.abs(diffDays(a.expected_harvest_date, simulationDate)) -
                    Math.abs(diffDays(b.expected_harvest_date, simulationDate)),
            )[0];
            const dLeft = diffDays(
                nearest.expected_harvest_date,
                simulationDate,
            );
            const phase = getHarvestPhase(dLeft);
            const suffix = inherited ? ' (Rekap Kec.)' : '';

            if (mapMode === 'harvest') {
                const countdown =
                    dLeft > 0
                        ? `H-${dLeft} hari`
                        : dLeft === 0
                          ? 'Hari Ini'
                          : `Lewat ${Math.abs(dLeft)} hari`;
                return `${phase.shortLabel} (${countdown}) • Tanam: ${formatNumber(totalTanam)} Ha${suffix}`;
            }
            if (mapMode === 'drought') {
                return totalKering > 0
                    ? `Kekeringan: ${formatNumber(totalKering)} Ha (dari ${formatNumber(totalTanam)} Ha)${suffix}`
                    : `Aman kekeringan • Tanam: ${formatNumber(totalTanam)} Ha${suffix}`;
            }
            return totalPuso > 0
                ? `Puso: ${formatNumber(totalPuso)} Ha (dari ${formatNumber(totalTanam)} Ha)${suffix}`
                : `Tidak ada puso • Tanam: ${formatNumber(totalTanam)} Ha${suffix}`;
        };

        if (desaLayer) {
            desaLayer.eachLayer((layer: LeafletAny) => {
                const props = layer.feature?.properties ?? {};
                const kec = String(props.KECAMATAN ?? '');
                const desa = String(props.DESA ?? '');
                const wilayahHa = Number(props.Luas_Ha ?? 0);
                const { list, inherited } = getVillageReportsEffective(
                    kec,
                    desa,
                );

                const baseStyle = computeStyleFromReports(list, kec, false);
                layer.setStyle(baseStyle);

                layer.off('mouseover');
                layer.off('mouseout');
                layer.off('click');
                layer.on({
                    mouseover: (e: LeafletAny) => {
                        e.target.setStyle({
                            ...baseStyle,
                            weight: 2.2,
                            color: '#0B3B68',
                            fillOpacity: Math.min(
                                0.95,
                                baseStyle.fillOpacity + 0.12,
                            ),
                        });
                    },
                    mouseout: (e: LeafletAny) => {
                        e.target.setStyle(baseStyle);
                    },
                    click: () => {
                        setSelectedArea({
                            level: 'desa',
                            kecamatan: kec,
                            desa,
                            wilayahHa,
                            inheritedFromKecamatan: inherited,
                            reports: list,
                        });
                    },
                });

                const statusLine = buildStatusLine(list, inherited);
                layer.unbindTooltip();
                layer.bindTooltip(
                    `<div style="font-family:IBM Plex Sans,sans-serif;font-size:12px;line-height:1.35;">
                        <div style="font-weight:700;color:#0F172A;">Desa ${desa}</div>
                        <div style="font-size:11px;color:#475569;">Kec. ${kec}</div>
                        <div style="margin-top:3px;font-size:11px;font-weight:600;color:#0B3B68;">${statusLine}</div>
                    </div>`,
                    { sticky: true, direction: 'top', opacity: 0.96 },
                );

                if (
                    mapLevel === 'desa' &&
                    filters.kecamatan !== 'ALL' &&
                    kec.trim().toUpperCase() === filters.kecamatan &&
                    layer.getBounds
                ) {
                    matchingBounds.extend(layer.getBounds());
                }
            });
        }

        if (kecInteractive) {
            kecInteractive.eachLayer((layer: LeafletAny) => {
                const props = layer.feature?.properties ?? {};
                const kec = String(props.nmkec ?? props.KECAMATAN ?? '')
                    .trim()
                    .toUpperCase();
                const list = reportsByKecamatan.get(kec) ?? [];

                const baseStyle = computeStyleFromReports(list, kec, true);
                layer.setStyle(baseStyle);

                layer.off('mouseover');
                layer.off('mouseout');
                layer.off('click');
                layer.on({
                    mouseover: (e: LeafletAny) => {
                        e.target.setStyle({
                            ...baseStyle,
                            weight: 2.6,
                            color: '#0B3B68',
                            fillOpacity: Math.min(
                                0.95,
                                baseStyle.fillOpacity + 0.12,
                            ),
                        });
                    },
                    mouseout: (e: LeafletAny) => {
                        e.target.setStyle(baseStyle);
                    },
                    click: () => {
                        setSelectedArea({
                            level: 'kecamatan',
                            kecamatan: kec,
                            desa: null,
                            wilayahHa: null,
                            reports: list,
                        });
                    },
                });

                const statusLine = buildStatusLine(list, false);
                layer.unbindTooltip();
                layer.bindTooltip(
                    `<div style="font-family:IBM Plex Sans,sans-serif;font-size:12px;line-height:1.35;">
                        <div style="font-weight:700;color:#0F172A;">Kecamatan ${kec}</div>
                        <div style="font-size:11px;color:#475569;">${list.length} laporan tercatat</div>
                        <div style="margin-top:3px;font-size:11px;font-weight:600;color:#0B3B68;">${statusLine}</div>
                    </div>`,
                    { sticky: true, direction: 'top', opacity: 0.96 },
                );

                if (
                    mapLevel === 'kecamatan' &&
                    filters.kecamatan !== 'ALL' &&
                    kec === filters.kecamatan &&
                    layer.getBounds
                ) {
                    matchingBounds.extend(layer.getBounds());
                }
            });
        }

        if (selectedArea) {
            if (selectedArea.level === 'kecamatan') {
                const kecKey = selectedArea.kecamatan.trim().toUpperCase();
                setSelectedArea((prev) =>
                    prev
                        ? {
                              ...prev,
                              reports: reportsByKecamatan.get(kecKey) ?? [],
                          }
                        : null,
                );
            } else if (selectedArea.desa) {
                const { list, inherited } = getVillageReportsEffective(
                    selectedArea.kecamatan,
                    selectedArea.desa,
                );
                setSelectedArea((prev) =>
                    prev
                        ? {
                              ...prev,
                              inheritedFromKecamatan: inherited,
                              reports: list,
                          }
                        : null,
                );
            }
        }

        if (filters.kecamatan !== 'ALL' && matchingBounds.isValid()) {
            map.fitBounds(matchingBounds, { padding: [24, 24], maxZoom: 13 });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        mapReady,
        mapLevel,
        mapMode,
        phaseFilter,
        simulationDate,
        reportsByVillage,
        kecamatanDirectReports,
        reportsByKecamatan,
        filters.kecamatan,
    ]);

    const focusAreaOnMap = (rep: VillageReport) => {
        const map = mapInstanceRef.current;
        if (!map) return;

        if (rep.scope_level === 'kecamatan' || !rep.desa) {
            setMapLevel('kecamatan');
            const kecKey = rep.kecamatan.trim().toUpperCase();
            const layer = kecLayersByKeyRef.current.get(kecKey);
            if (layer && layer.getBounds) {
                map.fitBounds(layer.getBounds(), {
                    padding: [36, 36],
                    maxZoom: 12.5,
                });
                setSelectedArea({
                    level: 'kecamatan',
                    kecamatan: kecKey,
                    desa: null,
                    wilayahHa: null,
                    reports: reportsByKecamatan.get(kecKey) ?? [],
                });
            }
        } else {
            setMapLevel('desa');
            const key = normalizeKey(rep.kecamatan, rep.desa);
            const layer = featureLayersByKeyRef.current.get(key);
            if (layer && layer.getBounds) {
                map.fitBounds(layer.getBounds(), {
                    padding: [40, 40],
                    maxZoom: 14,
                });
                const props = layer.feature?.properties ?? {};
                const { list, inherited } = getVillageReportsEffective(
                    rep.kecamatan,
                    rep.desa,
                );
                setSelectedArea({
                    level: 'desa',
                    kecamatan: rep.kecamatan,
                    desa: rep.desa,
                    wilayahHa: Number(props.Luas_Ha ?? 0),
                    inheritedFromKecamatan: inherited,
                    reports: list,
                });
            }
        }

        mapContainerRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
        });
    };

    // Build complete row list for active mapLevel (including Belum Tanam villages/kecamatan)
    const { allLevelRows, phaseCounts } = useMemo(() => {
        const rows: Array<
            VillageReport & {
                _reportCount?: number;
                _phaseKey: Exclude<PhaseKey, 'all'>;
                _isUnplanted?: boolean;
            }
        > = [];

        const counts: Record<Exclude<PhaseKey, 'all'>, number> = {
            belum_tanam: 0,
            vegetatif: 0,
            generatif: 0,
            menjelang_panen: 0,
            siap_panen: 0,
            panen_raya: 0,
            pasca_panen: 0,
        };

        if (mapLevel === 'kecamatan') {
            for (const kecName of kecamatanList) {
                if (
                    filters.kecamatan !== 'ALL' &&
                    kecName !== filters.kecamatan
                ) {
                    continue;
                }
                const list = reportsByKecamatan.get(kecName) ?? [];
                if (list.length === 0) {
                    counts.belum_tanam++;
                    rows.push({
                        id: -rows.length - 1,
                        scope_level: 'kecamatan',
                        kecamatan: kecName,
                        desa: null,
                        commodity_id: 0,
                        commodity_name: '-',
                        harvest_days: 0,
                        season_year: filters.year,
                        season_type:
                            filters.season === 'ALL' ? 'MT1' : filters.season,
                        planting_date: '',
                        expected_harvest_date: '',
                        planting_area_ha: 0,
                        drought_area_ha: 0,
                        puso_area_ha: 0,
                        drought_severity: 'none',
                        estimated_production_ton: 0,
                        notes: null,
                        _phaseKey: 'belum_tanam',
                        _isUnplanted: true,
                    });
                    continue;
                }

                const nearest = [...list].sort(
                    (a, b) =>
                        Math.abs(
                            diffDays(a.expected_harvest_date, simulationDate),
                        ) -
                        Math.abs(
                            diffDays(b.expected_harvest_date, simulationDate),
                        ),
                )[0];
                const earliestPlant = [...list].sort((a, b) =>
                    a.planting_date.localeCompare(b.planting_date),
                )[0];
                const uniqueCommodities = Array.from(
                    new Set(list.map((r) => r.commodity_name)),
                )
                    .slice(0, 2)
                    .join(', ');
                const phase = getHarvestPhase(
                    diffDays(nearest.expected_harvest_date, simulationDate),
                );
                counts[phase.key]++;

                rows.push({
                    ...nearest,
                    scope_level: 'kecamatan',
                    kecamatan: kecName,
                    desa: null,
                    commodity_name: uniqueCommodities || nearest.commodity_name,
                    planting_date: earliestPlant.planting_date,
                    planting_area_ha: list.reduce(
                        (s, r) => s + r.planting_area_ha,
                        0,
                    ),
                    drought_area_ha: list.reduce(
                        (s, r) => s + r.drought_area_ha,
                        0,
                    ),
                    puso_area_ha: list.reduce((s, r) => s + r.puso_area_ha, 0),
                    estimated_production_ton: list.reduce(
                        (s, r) => s + r.estimated_production_ton,
                        0,
                    ),
                    _reportCount: list.length,
                    _phaseKey: phase.key,
                });
            }
        } else {
            for (const r of reports) {
                const phase = getHarvestPhase(
                    diffDays(r.expected_harvest_date, simulationDate),
                );
                counts[phase.key]++;
                rows.push({
                    ...r,
                    _phaseKey: phase.key,
                });
            }

            let negId = -1;
            for (const [kecName, villages] of Object.entries(
                villagesByKecamatan ?? {},
            )) {
                if (
                    filters.kecamatan !== 'ALL' &&
                    kecName !== filters.kecamatan
                ) {
                    continue;
                }
                if ((kecamatanDirectReports.get(kecName) ?? []).length > 0) {
                    continue;
                }
                for (const v of villages) {
                    const vKey = normalizeKey(kecName, v.desa);
                    if (reportsByVillage.has(vKey)) continue;
                    counts.belum_tanam++;
                    rows.push({
                        id: negId--,
                        scope_level: 'desa',
                        kecamatan: kecName,
                        desa: v.desa,
                        commodity_id: 0,
                        commodity_name: '-',
                        harvest_days: 0,
                        season_year: filters.year,
                        season_type:
                            filters.season === 'ALL' ? 'MT1' : filters.season,
                        planting_date: '',
                        expected_harvest_date: '',
                        planting_area_ha: 0,
                        drought_area_ha: 0,
                        puso_area_ha: 0,
                        drought_severity: 'none',
                        estimated_production_ton: 0,
                        notes: null,
                        _phaseKey: 'belum_tanam',
                        _isUnplanted: true,
                    });
                }
            }
        }

        return { allLevelRows: rows, phaseCounts: counts };
    }, [
        mapLevel,
        kecamatanList,
        villagesByKecamatan,
        reports,
        reportsByVillage,
        kecamatanDirectReports,
        reportsByKecamatan,
        filters.kecamatan,
        filters.year,
        filters.season,
        simulationDate,
    ]);

    const filteredTableReports = useMemo(() => {
        const q = searchText.trim().toLowerCase();

        const filtered = allLevelRows.filter((r) => {
            if (mapMode === 'drought' && r.drought_area_ha <= 0) return false;
            if (mapMode === 'puso' && r.puso_area_ha <= 0) return false;
            if (mapMode === 'harvest') {
                if (phaseFilter === 'all') {
                    if (r._isUnplanted) return false;
                } else if (r._phaseKey !== phaseFilter) {
                    return false;
                }
            }
            if (!q) return true;
            return (
                (r.desa ?? '').toLowerCase().includes(q) ||
                r.kecamatan.toLowerCase().includes(q) ||
                r.commodity_name.toLowerCase().includes(q)
            );
        });

        if (mapMode === 'drought') {
            return filtered.sort(
                (a, b) => b.drought_area_ha - a.drought_area_ha,
            );
        }
        if (mapMode === 'puso') {
            return filtered.sort((a, b) => b.puso_area_ha - a.puso_area_ha);
        }
        if (phaseFilter === 'belum_tanam') {
            return filtered.sort((a, b) =>
                `${a.kecamatan}|${a.desa ?? ''}`.localeCompare(
                    `${b.kecamatan}|${b.desa ?? ''}`,
                ),
            );
        }
        return filtered.sort(
            (a, b) =>
                diffDays(a.expected_harvest_date, simulationDate) -
                diffDays(b.expected_harvest_date, simulationDate),
        );
    }, [allLevelRows, searchText, mapMode, phaseFilter, simulationDate]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredTableReports.length / perPage),
    );
    const safePage = Math.min(currentPage, totalPages);
    const paginatedTableReports = useMemo(() => {
        const start = (safePage - 1) * perPage;
        return filteredTableReports.slice(start, start + perPage);
    }, [filteredTableReports, safePage, perPage]);

    useEffect(() => {
        setCurrentPage(1);
    }, [
        searchText,
        mapLevel,
        mapMode,
        phaseFilter,
        simulationDate,
        filters.year,
        filters.season,
        filters.commodity_id,
        filters.kecamatan,
        perPage,
    ]);

    const exportPdfUrl = useMemo(() => {
        const params = new URLSearchParams();
        params.set('year', String(filters.year));
        params.set('season', filters.season);
        params.set('mode', mapMode);
        params.set('level', mapLevel);
        if (mapMode === 'harvest' && phaseFilter !== 'all') {
            params.set('phase', phaseFilter);
        }
        if (filters.commodity_id) {
            params.set('commodity_id', String(filters.commodity_id));
        }
        if (filters.kecamatan && filters.kecamatan !== 'ALL') {
            params.set('kecamatan', filters.kecamatan);
        }
        if (searchText.trim()) {
            params.set('search', searchText.trim());
        }
        params.set('ref_date', simulationDate);
        return `/peta-tanam/export-pdf?${params.toString()}`;
    }, [filters, mapMode, mapLevel, phaseFilter, searchText, simulationDate]);

    const visiblePageNumbers = useMemo(() => {
        const pages: Array<number | 'ellipsis'> = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
            return pages;
        }
        pages.push(1);
        if (safePage > 3) pages.push('ellipsis');
        const start = Math.max(2, safePage - 1);
        const end = Math.min(totalPages - 1, safePage + 1);
        for (let i = start; i <= end; i++) pages.push(i);
        if (safePage < totalPages - 2) pages.push('ellipsis');
        pages.push(totalPages);
        return pages;
    }, [totalPages, safePage]);

    return (
        <>
            <Head title="Peta Sebaran Tanam, Kekeringan, Puso & Perkiraan Panen — SI Ketan AYU" />

            <PublicLayout activeNav="tanam">
                {/* ==================== GOVTECH HERO BANNER ==================== */}
                <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-[#0A4785] via-[#1360B0] to-[#2574C7] py-10 text-white sm:py-12 lg:py-14">
                    {/* Subtle Radial Dot Matrix Pattern */}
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
                            <div className="space-y-4 lg:col-span-7">
                                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-medium text-blue-50 backdrop-blur-sm">
                                    <span className="relative flex size-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-75" />
                                        <span className="relative inline-flex size-2 rounded-full bg-[#F59E0B]" />
                                    </span>
                                    <span className="font-bold tracking-wide text-white">
                                        BIDANG TANAMAN PANGAN
                                    </span>
                                    <span className="text-white/40">|</span>
                                    <span className="text-blue-100">
                                        {totalVillages} Desa • {totalKecamatan}{' '}
                                        Kecamatan
                                    </span>
                                </div>

                                <div className="space-y-2.5">
                                    <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-[34px] lg:leading-[1.18]">
                                        Peta Sebaran Luas Tanam,{' '}
                                        <span className="text-sky-200">
                                            Kekeringan, Puso &amp; Perkiraan
                                            Panen
                                        </span>
                                    </h1>
                                    <p className="prose-measure text-sm leading-relaxed text-blue-100/90 sm:text-base">
                                        Pemantauan geospasial interaktif level
                                        desa dan kecamatan di Kabupaten
                                        Indramayu. Lacak fase pertumbuhan
                                        tanaman dengan gradasi warna otomatis
                                        menjelang panen, simulasi waktu panen,
                                        serta sebaran lahan terdampak kekeringan
                                        dan puso.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    <Button
                                        size="lg"
                                        asChild
                                        className="h-11 gap-2 rounded-xl bg-[#F59E0B] px-5 font-bold text-slate-900 shadow-md hover:bg-amber-400"
                                    >
                                        <a href="#peta-sebaran-tanam">
                                            <Wheat className="size-4" />
                                            <span>Jelajahi Peta Sebaran</span>
                                        </a>
                                    </Button>
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        asChild
                                        className="h-11 gap-2 rounded-xl border-white/25 bg-white/15 px-5 font-semibold text-white hover:border-white/40 hover:bg-white/25 hover:text-white"
                                    >
                                        <a href="#daftar-wilayah-tanam">
                                            <FileDown className="size-4 text-sky-200" />
                                            <span>
                                                Daftar Wilayah &amp; Export PDF
                                            </span>
                                        </a>
                                    </Button>
                                </div>
                            </div>

                            {/* Right Floating White Summary Card */}
                            <div className="lg:col-span-5">
                                <div className="rounded-2xl border border-white/20 bg-white p-5 text-[#1E293B] shadow-2xl dark:border-border dark:bg-card dark:text-foreground">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-border">
                                        <div>
                                            <h2 className="text-sm font-bold text-[#0F172A] dark:text-foreground">
                                                Ringkasan Pemantauan{' '}
                                                {filters.season === 'ALL'
                                                    ? 'Semua Musim'
                                                    : filters.season}{' '}
                                                {filters.year}
                                            </h2>
                                            <p className="text-[11px] text-slate-500">
                                                Tanggal Pantau:{' '}
                                                <strong className="text-primary">
                                                    {formatDateId(
                                                        simulationDate,
                                                    )}
                                                </strong>
                                            </p>
                                        </div>
                                        <Badge
                                            variant="success"
                                            className="text-[10px]"
                                        >
                                            LIVE GIS
                                        </Badge>
                                    </div>

                                    <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                                        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/75 p-3 dark:border-emerald-500/25 dark:bg-emerald-950/35">
                                            <div className="flex items-center justify-between gap-1">
                                                <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                                                    Total Luas Tanam
                                                </p>
                                                <Sprout className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                            </div>
                                            <p className="mt-1 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                {formatNumber(kpi.totalPlanting)}{' '}
                                                Ha
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                {kpi.plantedVillages} desa •{' '}
                                                {kpi.plantedKecamatan}/
                                                {totalKecamatan} kec.
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-200/80 bg-[#FEF6D8]/80 p-3 dark:border-amber-500/25 dark:bg-amber-950/35">
                                            <div className="flex items-center justify-between gap-1">
                                                <p className="text-[11px] font-semibold text-[#A16207] dark:text-amber-300">
                                                    Siap / Panen Raya
                                                </p>
                                                <Wheat className="size-3.5 text-[#A16207] dark:text-amber-400" />
                                            </div>
                                            <p className="mt-1 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                {formatNumber(
                                                    kpi.readyHarvestHa,
                                                )}{' '}
                                                Ha
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                {kpi.readyHarvestCount} wil. •
                                                Est.{' '}
                                                {formatNumber(
                                                    kpi.totalProduction,
                                                    0,
                                                )}{' '}
                                                Ton GKP
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-orange-200/70 bg-orange-50/75 p-3 dark:border-orange-500/25 dark:bg-orange-950/35">
                                            <div className="flex items-center justify-between gap-1">
                                                <p className="text-[11px] font-semibold text-orange-800 dark:text-orange-300">
                                                    Luas Kekeringan
                                                </p>
                                                <Droplets className="size-3.5 text-orange-600 dark:text-orange-400" />
                                            </div>
                                            <p className="mt-1 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                {formatNumber(kpi.totalDrought)}{' '}
                                                Ha
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                {kpi.droughtCount} wilayah
                                                terdampak
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-rose-200/70 bg-rose-50/75 p-3 dark:border-rose-500/25 dark:bg-rose-950/35">
                                            <div className="flex items-center justify-between gap-1">
                                                <p className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                                                    Luas Puso
                                                </p>
                                                <AlertTriangle className="size-3.5 text-rose-600 dark:text-rose-400" />
                                            </div>
                                            <p className="mt-1 text-lg font-extrabold text-[#0F172A] dark:text-white">
                                                {formatNumber(kpi.totalPuso)} Ha
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                {kpi.pusoCount} wilayah
                                                melaporkan
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <main
                    id="peta-sebaran-tanam"
                    className="mx-auto max-w-[1280px] scroll-mt-20 space-y-5 px-4 py-6 sm:px-6"
                >
                    {/* Map Control Bar */}
                    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-border dark:bg-card">
                        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                            {/* Level Switcher (Desa vs Kecamatan) + Mode Switcher */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-border dark:bg-secondary">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMapLevel('desa');
                                            setSelectedArea(null);
                                        }}
                                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                            mapLevel === 'desa'
                                                ? 'bg-shell text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                        }`}
                                    >
                                        Level Desa ({totalVillages})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMapLevel('kecamatan');
                                            setSelectedArea(null);
                                        }}
                                        className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                            mapLevel === 'kecamatan'
                                                ? 'bg-shell text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                        }`}
                                    >
                                        Level Kecamatan ({totalKecamatan})
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-secondary">
                                    <button
                                        type="button"
                                        onClick={() => setMapMode('harvest')}
                                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            mapMode === 'harvest'
                                                ? 'bg-primary text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                        }`}
                                    >
                                        <Wheat className="size-3.5" />
                                        Tanam &amp; Panen
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMapMode('drought')}
                                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            mapMode === 'drought'
                                                ? 'bg-orange-600 text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                        }`}
                                    >
                                        <Droplets className="size-3.5" />
                                        Kekeringan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMapMode('puso')}
                                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            mapMode === 'puso'
                                                ? 'bg-rose-600 text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                                        }`}
                                    >
                                        <AlertTriangle className="size-3.5" />
                                        Puso
                                    </button>
                                </div>
                            </div>

                            {/* Harvest Time Simulation Controls */}
                            {mapMode === 'harvest' && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        <Calendar className="size-3.5 text-primary" />
                                        Simulasi Waktu:
                                    </span>
                                    {[
                                        { label: 'Hari Ini', months: 0 },
                                        { label: '+1 Bln', months: 1 },
                                        { label: '+2 Bln', months: 2 },
                                        { label: '+3 Bln', months: 3 },
                                    ].map((preset) => {
                                        const target = addMonthsToIso(
                                            todayDate,
                                            preset.months,
                                        );
                                        const active = simulationDate === target;
                                        return (
                                            <button
                                                key={preset.label}
                                                type="button"
                                                onClick={() =>
                                                    setSimulationDate(target)
                                                }
                                                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                                    active
                                                        ? 'border-primary bg-[#EAF4FF] text-primary'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-border dark:bg-card dark:text-slate-300'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                    <input
                                        type="date"
                                        value={simulationDate}
                                        onChange={(e) =>
                                            e.target.value &&
                                            setSimulationDate(e.target.value)
                                        }
                                        className="h-7.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 dark:border-border dark:bg-card dark:text-foreground"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Server Filters Row */}
                        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3 lg:grid-cols-6 dark:border-border">
                            <select
                                value={filters.year}
                                onChange={(e) =>
                                    applyServerFilter({
                                        year: Number(e.target.value),
                                    })
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                {availableYears.map((y) => (
                                    <option key={y} value={y}>
                                        Tahun {y}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.season}
                                onChange={(e) =>
                                    applyServerFilter({
                                        season: e.target.value,
                                    })
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Musim</option>
                                <option value="MT1">Musim Tanam I (MT1)</option>
                                <option value="MT2">Musim Tanam II (MT2)</option>
                                <option value="MT3">Musim Tanam III (MT3)</option>
                            </select>

                            <select
                                value={filters.commodity_id ?? ''}
                                onChange={(e) =>
                                    applyServerFilter({
                                        commodity_id: e.target.value
                                            ? Number(e.target.value)
                                            : null,
                                    })
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="">Semua Komoditas</option>
                                {commodities.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name} ({c.harvest_days} HST)
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.kecamatan}
                                onChange={(e) =>
                                    applyServerFilter({
                                        kecamatan: e.target.value,
                                    })
                                }
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                            >
                                <option value="ALL">Semua Kecamatan (31)</option>
                                {kecamatanList.map((kec) => (
                                    <option key={kec} value={kec}>
                                        Kec. {kec}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                onClick={() =>
                                    setShowKecBorder((prev) => !prev)
                                }
                                className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                                    showKecBorder
                                        ? 'border-blue-200 bg-[#EAF4FF] text-primary'
                                        : 'border-slate-200 bg-white text-slate-600'
                                }`}
                            >
                                <Layers className="size-3.5" />
                                Batas Kec.
                            </button>

                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-9 gap-1.5 rounded-xl text-xs"
                                onClick={() => {
                                    setSimulationDate(todayDate);
                                    setSearchText('');
                                    setPhaseFilter('all');
                                    applyServerFilter({
                                        season: 'MT1',
                                        commodity_id: null,
                                        kecamatan: 'ALL',
                                    });
                                }}
                            >
                                <RotateCcw className="size-3.5" />
                                Reset Filter
                            </Button>
                        </div>
                    </section>

                    {/* Map + Detail Panel */}
                    <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        {/* Interactive Village Map */}
                        <div className="isolate relative z-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-8 dark:border-border dark:bg-card">
                            <div className="relative z-0 h-[500px] w-full sm:h-[560px]">
                                <div
                                    ref={mapContainerRef}
                                    className="h-full w-full"
                                />
                                {mapLoading && (
                                    <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/80 backdrop-blur-xs">
                                        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-md">
                                            Memuat peta {totalVillages} desa
                                            &amp; {totalKecamatan} kecamatan
                                            Kabupaten Indramayu...
                                        </div>
                                    </div>
                                )}
                                {mapError && (
                                    <div className="absolute inset-0 z-[500] flex items-center justify-center bg-rose-50/95 p-4 text-center text-xs font-semibold text-rose-700">
                                        {mapError}
                                    </div>
                                )}
                            </div>

                            {/* Compact Dynamic Legend Strip */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600 dark:border-border dark:bg-secondary/40 dark:text-slate-300">
                                <span className="font-bold text-slate-800 dark:text-white">
                                    Keterangan Warna:
                                </span>
                                {mapMode === 'harvest' && (
                                    <>
                                        {(
                                            [
                                                {
                                                    key: 'belum_tanam',
                                                    label: 'Belum Tanam',
                                                    swatch: 'bg-[#CBD5E1] ring-1 ring-slate-400/60',
                                                },
                                                {
                                                    key: 'vegetatif',
                                                    label: 'Vegetatif (>60 hr)',
                                                    swatch: 'bg-[#86EFAC]',
                                                },
                                                {
                                                    key: 'generatif',
                                                    label: 'Generatif (31–60 hr)',
                                                    swatch: 'bg-[#16A34A]',
                                                },
                                                {
                                                    key: 'menjelang_panen',
                                                    label: 'Menjelang Panen (15–30 hr)',
                                                    swatch: 'bg-[#FACC15]',
                                                },
                                                {
                                                    key: 'siap_panen',
                                                    label: 'Siap Panen (1–14 hr)',
                                                    swatch: 'bg-[#F59E0B]',
                                                },
                                                {
                                                    key: 'panen_raya',
                                                    label: 'Panen Raya (≤0 hr)',
                                                    swatch: 'bg-[#EA580C]',
                                                },
                                            ] as Array<{
                                                key: PhaseKey;
                                                label: string;
                                                swatch: string;
                                            }>
                                        ).map((item) => {
                                            const active =
                                                phaseFilter === item.key;
                                            return (
                                                <button
                                                    key={item.key}
                                                    type="button"
                                                    onClick={() =>
                                                        setPhaseFilter(
                                                            active
                                                                ? 'all'
                                                                : item.key,
                                                        )
                                                    }
                                                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 transition ${
                                                        active
                                                            ? 'bg-primary font-bold text-white shadow-2xs'
                                                            : 'hover:bg-slate-200/70 dark:hover:bg-secondary'
                                                    }`}
                                                    title="Klik untuk menyaring wilayah di peta & tabel"
                                                >
                                                    <span
                                                        className={`size-2.5 rounded-xs ${item.swatch}`}
                                                    />
                                                    <span>{item.label}</span>
                                                </button>
                                            );
                                        })}
                                        {phaseFilter !== 'all' && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPhaseFilter('all')
                                                }
                                                className="ml-auto cursor-pointer text-[11px] font-bold text-primary underline hover:text-[#0052A3]"
                                            >
                                                Tampilkan Semua
                                            </button>
                                        )}
                                    </>
                                )}
                                {mapMode === 'drought' && (
                                    <>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#E2E8F0]" />
                                            Aman (0 Ha)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#FDE68A]" />
                                            Ringan (&lt;20 Ha)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#FB923C]" />
                                            Sedang (20–50 Ha)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#DC2626]" />
                                            Berat (&gt;50 Ha)
                                        </span>
                                    </>
                                )}
                                {mapMode === 'puso' && (
                                    <>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#E2E8F0]" />
                                            Tidak Ada Puso (0 Ha)
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#FDA4AF]" />
                                            &lt;10 Ha
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#F43F5E]" />
                                            10–25 Ha
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-3 rounded-xs bg-[#9F1239]" />
                                            &gt;25 Ha
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Area Detail Inspector Panel */}
                        <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4 lg:h-[608px] dark:border-border dark:bg-card">
                            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-border">
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-primary" />
                                    <h2 className="text-sm font-bold text-[#1E293B] dark:text-white">
                                        {mapLevel === 'kecamatan'
                                            ? 'Informasi Detail Kecamatan'
                                            : 'Informasi Detail Desa'}
                                    </h2>
                                </div>
                                {selectedArea &&
                                    selectedArea.reports.length > 0 && (
                                        <Badge
                                            variant="secondary"
                                            className="text-[10px]"
                                        >
                                            {selectedArea.reports.length}{' '}
                                            Laporan
                                        </Badge>
                                    )}
                            </div>

                            {!selectedArea ? (
                                <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                                    <div className="flex size-12 items-center justify-center rounded-2xl bg-[#EAF4FF] text-primary">
                                        <MapPin className="size-6" />
                                    </div>
                                    <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">
                                        {mapLevel === 'kecamatan'
                                            ? 'Klik Salah Satu Poligon Kecamatan'
                                            : 'Klik Salah Satu Poligon Desa'}
                                    </p>
                                    <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                                        Pilih wilayah pada peta di sebelah kiri
                                        untuk melihat rincian luas tanam,
                                        perkiraan tanggal panen, kekeringan, dan
                                        puso.
                                    </p>
                                </div>
                            ) : (
                                <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3">
                                    {/* Pinned Area Header */}
                                    <div className="shrink-0 rounded-xl border border-blue-200/70 bg-[#EAF4FF]/60 p-3 dark:border-primary/30 dark:bg-primary/15">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[10px] font-bold tracking-wider text-primary uppercase">
                                                {selectedArea.level ===
                                                'kecamatan'
                                                    ? 'Rekap Tingkat Kecamatan'
                                                    : `Kecamatan ${selectedArea.kecamatan}`}
                                            </p>
                                            {selectedArea.inheritedFromKecamatan && (
                                                <Badge
                                                    variant="secondary"
                                                    className="text-[10px]"
                                                >
                                                    Data Rekap Kecamatan
                                                </Badge>
                                            )}
                                        </div>
                                        <h3 className="mt-0.5 text-base font-extrabold text-[#0F172A] dark:text-white">
                                            {selectedArea.level === 'kecamatan'
                                                ? `Kecamatan ${selectedArea.kecamatan}`
                                                : `Desa ${selectedArea.desa}`}
                                        </h3>
                                        {selectedArea.wilayahHa !== null && (
                                            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                                Luas wilayah administratif:{' '}
                                                <strong>
                                                    {formatNumber(
                                                        selectedArea.wilayahHa,
                                                        2,
                                                    )}{' '}
                                                    Ha
                                                </strong>
                                            </p>
                                        )}
                                    </div>

                                    {selectedArea.reports.length === 0 ? (
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                                            Belum ada laporan tanam pada musim
                                            &amp; filter yang dipilih (Status:
                                            Bera / Belum Tanam).
                                        </div>
                                    ) : selectedArea.level === 'kecamatan' ? (
                                        <>
                                            {/* Pinned Kecamatan Aggregate KPI Strip */}
                                            <div className="grid shrink-0 grid-cols-3 gap-2 text-center text-xs">
                                                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-2">
                                                    <span className="block text-[10px] font-medium text-emerald-700">
                                                        Total Tanam
                                                    </span>
                                                    <strong className="text-xs font-extrabold text-emerald-900">
                                                        {formatNumber(
                                                            selectedArea.reports.reduce(
                                                                (s, r) =>
                                                                    s +
                                                                    r.planting_area_ha,
                                                                0,
                                                            ),
                                                        )}{' '}
                                                        Ha
                                                    </strong>
                                                </div>
                                                <div className="rounded-xl border border-orange-200/70 bg-orange-50/70 p-2">
                                                    <span className="block text-[10px] font-medium text-orange-700">
                                                        Kekeringan
                                                    </span>
                                                    <strong className="text-xs font-extrabold text-orange-900">
                                                        {formatNumber(
                                                            selectedArea.reports.reduce(
                                                                (s, r) =>
                                                                    s +
                                                                    r.drought_area_ha,
                                                                0,
                                                            ),
                                                        )}{' '}
                                                        Ha
                                                    </strong>
                                                </div>
                                                <div className="rounded-xl border border-rose-200/70 bg-rose-50/70 p-2">
                                                    <span className="block text-[10px] font-medium text-rose-700">
                                                        Total Puso
                                                    </span>
                                                    <strong className="text-xs font-extrabold text-rose-900">
                                                        {formatNumber(
                                                            selectedArea.reports.reduce(
                                                                (s, r) =>
                                                                    s +
                                                                    r.puso_area_ha,
                                                                0,
                                                            ),
                                                        )}{' '}
                                                        Ha
                                                    </strong>
                                                </div>
                                            </div>

                                            {/* Scrollable Compact Village List inside Kecamatan */}
                                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                                <span>
                                                    Rincian Desa / Laporan
                                                </span>
                                                <span className="text-[10px] font-normal">
                                                    Klik baris untuk detail
                                                </span>
                                            </div>
                                            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                                                {selectedArea.reports.map(
                                                    (rep) => {
                                                        const daysLeft =
                                                            diffDays(
                                                                rep.expected_harvest_date,
                                                                simulationDate,
                                                            );
                                                        const phase =
                                                            getHarvestPhase(
                                                                daysLeft,
                                                            );
                                                        const isExpanded =
                                                            expandedReportId ===
                                                            rep.id;

                                                        return (
                                                            <div
                                                                key={rep.id}
                                                                onClick={() =>
                                                                    setExpandedReportId(
                                                                        isExpanded
                                                                            ? null
                                                                            : rep.id,
                                                                    )
                                                                }
                                                                className="cursor-pointer rounded-xl border border-slate-200 bg-white p-2.5 transition hover:border-blue-200 hover:bg-slate-50/70 dark:border-border dark:bg-card"
                                                            >
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <p className="truncate text-xs font-bold text-[#0F172A] dark:text-white">
                                                                        {rep.desa
                                                                            ? `Desa ${rep.desa}`
                                                                            : 'Rekap Kecamatan'}
                                                                    </p>
                                                                    <span
                                                                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${phase.badgeClass}`}
                                                                    >
                                                                        {
                                                                            phase.shortLabel
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                                                    <span className="truncate">
                                                                        {
                                                                            rep.commodity_name
                                                                        }
                                                                    </span>
                                                                    <span className="shrink-0 font-semibold text-emerald-700 dark:text-emerald-300">
                                                                        {formatNumber(
                                                                            rep.planting_area_ha,
                                                                        )}{' '}
                                                                        Ha
                                                                    </span>
                                                                </div>
                                                                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                                                                    <span>
                                                                        Panen:{' '}
                                                                        <strong className="text-slate-700 dark:text-slate-200">
                                                                            {formatDateId(
                                                                                rep.expected_harvest_date,
                                                                            )}
                                                                        </strong>
                                                                    </span>
                                                                    <span className="font-mono font-semibold text-primary">
                                                                        {daysLeft >
                                                                        0
                                                                            ? `H-${daysLeft} hr`
                                                                            : daysLeft ===
                                                                                0
                                                                              ? 'Hari ini'
                                                                              : `+${Math.abs(daysLeft)} hr`}
                                                                    </span>
                                                                </div>

                                                                {isExpanded && (
                                                                    <div className="mt-2.5 space-y-2 border-t border-slate-100 pt-2 text-[11px] dark:border-border">
                                                                        <div className="flex items-center justify-between text-slate-600">
                                                                            <span>
                                                                                Tgl
                                                                                Tanam:{' '}
                                                                                <strong>
                                                                                    {formatDateId(
                                                                                        rep.planting_date,
                                                                                    )}
                                                                                </strong>
                                                                            </span>
                                                                            <span>
                                                                                {
                                                                                    rep.season_type
                                                                                }{' '}
                                                                                {
                                                                                    rep.season_year
                                                                                }
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 text-[10px]">
                                                                            <span className="rounded-md bg-orange-50 px-2 py-0.5 font-semibold text-orange-700">
                                                                                Kering:{' '}
                                                                                {formatNumber(
                                                                                    rep.drought_area_ha,
                                                                                )}{' '}
                                                                                Ha
                                                                            </span>
                                                                            <span className="rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                                                                                Puso:{' '}
                                                                                {formatNumber(
                                                                                    rep.puso_area_ha,
                                                                                )}{' '}
                                                                                Ha
                                                                            </span>
                                                                        </div>
                                                                        {rep.notes && (
                                                                            <p className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 dark:bg-secondary/40 dark:text-slate-300">
                                                                                {
                                                                                    rep.notes
                                                                                }
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    },
                                                )}
                                            </div>
                                        </>
                                    ) : (
                                        /* Scrollable Detailed Desa Cards */
                                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
                                            {selectedArea.reports.map((rep) => {
                                                const daysLeft = diffDays(
                                                    rep.expected_harvest_date,
                                                    simulationDate,
                                                );
                                                const phase =
                                                    getHarvestPhase(daysLeft);

                                                return (
                                                    <div
                                                        key={rep.id}
                                                        className="space-y-3 rounded-xl border border-slate-200 p-3.5 dark:border-border"
                                                    >
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div>
                                                                <p className="text-xs font-bold text-[#0F172A] dark:text-white">
                                                                    {
                                                                        rep.commodity_name
                                                                    }
                                                                </p>
                                                                <p className="text-[11px] text-slate-500">
                                                                    {rep.scope_level ===
                                                                    'kecamatan'
                                                                        ? 'Rekap Kecamatan'
                                                                        : 'Level Desa'}{' '}
                                                                    •{' '}
                                                                    {
                                                                        rep.season_type
                                                                    }{' '}
                                                                    {
                                                                        rep.season_year
                                                                    }{' '}
                                                                    (
                                                                    {
                                                                        rep.harvest_days
                                                                    }{' '}
                                                                    HST)
                                                                </p>
                                                            </div>
                                                            <span
                                                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${phase.badgeClass}`}
                                                            >
                                                                {
                                                                    phase.shortLabel
                                                                }
                                                            </span>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                                            <div className="rounded-lg bg-slate-50 p-2 dark:bg-secondary/50">
                                                                <span className="block text-[10px] text-slate-500">
                                                                    Tgl Tanam
                                                                </span>
                                                                <strong className="text-slate-800 dark:text-white">
                                                                    {formatDateId(
                                                                        rep.planting_date,
                                                                    )}
                                                                </strong>
                                                            </div>
                                                            <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-950/40">
                                                                <span className="block text-[10px] text-amber-700 dark:text-amber-300">
                                                                    Perkiraan
                                                                    Panen
                                                                </span>
                                                                <strong className="text-amber-900 dark:text-amber-200">
                                                                    {formatDateId(
                                                                        rep.expected_harvest_date,
                                                                    )}
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                                                            <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/70 p-2">
                                                                <span className="block text-[10px] text-emerald-700">
                                                                    Tanam
                                                                </span>
                                                                <strong className="text-emerald-900">
                                                                    {formatNumber(
                                                                        rep.planting_area_ha,
                                                                    )}{' '}
                                                                    Ha
                                                                </strong>
                                                            </div>
                                                            <div className="rounded-lg border border-orange-200/70 bg-orange-50/70 p-2">
                                                                <span className="block text-[10px] text-orange-700">
                                                                    Kering
                                                                </span>
                                                                <strong className="text-orange-900">
                                                                    {formatNumber(
                                                                        rep.drought_area_ha,
                                                                    )}{' '}
                                                                    Ha
                                                                </strong>
                                                            </div>
                                                            <div className="rounded-lg border border-rose-200/70 bg-rose-50/70 p-2">
                                                                <span className="block text-[10px] text-rose-700">
                                                                    Puso
                                                                </span>
                                                                <strong className="text-rose-900">
                                                                    {formatNumber(
                                                                        rep.puso_area_ha,
                                                                    )}{' '}
                                                                    Ha
                                                                </strong>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-600 dark:border-border dark:text-slate-300">
                                                            <span>
                                                                Hitung Mundur
                                                                Panen
                                                            </span>
                                                            <strong className="font-mono text-primary">
                                                                {daysLeft > 0
                                                                    ? `H-${daysLeft} hari lagi`
                                                                    : daysLeft ===
                                                                        0
                                                                      ? 'Hari ini'
                                                                      : `Lewat ${Math.abs(daysLeft)} hari`}
                                                            </strong>
                                                        </div>

                                                        {rep.notes && (
                                                            <p className="rounded-lg bg-slate-50 p-2 text-[11px] leading-relaxed text-slate-600 dark:bg-secondary/40 dark:text-slate-300">
                                                                {rep.notes}
                                                            </p>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Village Summary Table */}
                    <section
                        id="daftar-wilayah-tanam"
                        className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-border dark:bg-card"
                    >
                        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center dark:border-border">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="size-2 rounded-full bg-primary" />
                                <h2 className="text-sm font-bold text-[#1E293B] sm:text-base dark:text-white">
                                    {mapLevel === 'kecamatan'
                                        ? 'Daftar Kecamatan Terpantau'
                                        : 'Daftar Desa Terpantau'}{' '}
                                    ({filteredTableReports.length})
                                </h2>
                                <Badge variant="secondary" className="text-[10px]">
                                    {mapMode === 'drought'
                                        ? 'Filter: Terdampak Kekeringan'
                                        : mapMode === 'puso'
                                          ? 'Filter: Terdampak Puso'
                                          : 'Filter: Tanam & Panen'}
                                </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-full sm:w-60">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                                    <Input
                                        value={searchText}
                                        onChange={(e) =>
                                            setSearchText(e.target.value)
                                        }
                                        placeholder="Cari desa, kecamatan..."
                                        className="h-9 rounded-xl pl-8 text-xs"
                                    />
                                </div>
                                <select
                                    value={perPage}
                                    onChange={(e) =>
                                        setPerPage(Number(e.target.value))
                                    }
                                    aria-label="Jumlah data per halaman"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 dark:border-border dark:bg-secondary dark:text-foreground"
                                >
                                    <option value={15}>15 / hal</option>
                                    <option value={30}>30 / hal</option>
                                    <option value={50}>50 / hal</option>
                                    <option value={100}>100 / hal</option>
                                </select>
                                <a
                                    href={exportPdfUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0052A3]"
                                >
                                    <FileDown className="size-3.5" />
                                    <span>Export PDF</span>
                                </a>
                            </div>
                        </div>

                        {/* Interactive Phase Filter Bar (Tanam & Panen Mode) */}
                        {mapMode === 'harvest' && (
                            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-border dark:bg-secondary/20">
                                <span className="mr-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                    Filter Status Fase:
                                </span>
                                {(
                                    [
                                        {
                                            key: 'all',
                                            label: 'Semua Tertanam',
                                            dot: 'bg-primary',
                                            count: allLevelRows.filter(
                                                (r) => !r._isUnplanted,
                                            ).length,
                                        },
                                        {
                                            key: 'belum_tanam',
                                            label: 'Belum Tanam',
                                            dot: 'bg-[#CBD5E1] ring-1 ring-slate-400',
                                            count: phaseCounts.belum_tanam,
                                        },
                                        {
                                            key: 'vegetatif',
                                            label: 'Vegetatif',
                                            dot: 'bg-[#86EFAC]',
                                            count: phaseCounts.vegetatif,
                                        },
                                        {
                                            key: 'generatif',
                                            label: 'Generatif',
                                            dot: 'bg-[#16A34A]',
                                            count: phaseCounts.generatif,
                                        },
                                        {
                                            key: 'menjelang_panen',
                                            label: 'Menjelang Panen',
                                            dot: 'bg-[#FACC15]',
                                            count: phaseCounts.menjelang_panen,
                                        },
                                        {
                                            key: 'siap_panen',
                                            label: 'Siap Panen',
                                            dot: 'bg-[#F59E0B]',
                                            count: phaseCounts.siap_panen,
                                        },
                                        {
                                            key: 'panen_raya',
                                            label: 'Panen Raya',
                                            dot: 'bg-[#EA580C]',
                                            count: phaseCounts.panen_raya,
                                        },
                                    ] as Array<{
                                        key: PhaseKey;
                                        label: string;
                                        dot: string;
                                        count: number;
                                    }>
                                ).map((tab) => {
                                    const active = phaseFilter === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() =>
                                                setPhaseFilter(tab.key)
                                            }
                                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                                                active
                                                    ? 'border-primary bg-primary text-white shadow-xs'
                                                    : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-[#EAF4FF]/50 dark:border-border dark:bg-card dark:text-slate-200'
                                            }`}
                                        >
                                            <span
                                                className={`size-2 rounded-full ${active ? 'bg-white' : tab.dot}`}
                                            />
                                            <span>{tab.label}</span>
                                            <span
                                                className={`rounded-full px-1.5 text-[10px] font-bold ${
                                                    active
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-slate-100 text-slate-600 dark:bg-secondary dark:text-slate-300'
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:border-border dark:bg-secondary/40 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">
                                            Desa / Kecamatan
                                        </th>
                                        <th className="px-4 py-3">Komoditas</th>
                                        <th className="px-4 py-3">Tgl Tanam</th>
                                        <th className="px-4 py-3">
                                            Est. Panen
                                        </th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">
                                            Tanam (Ha)
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Kering (Ha)
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            Puso (Ha)
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-border">
                                    {paginatedTableReports.map((rep) => {
                                            const daysLeft = rep._isUnplanted
                                                ? null
                                                : diffDays(
                                                      rep.expected_harvest_date,
                                                      simulationDate,
                                                  );
                                            const phase =
                                                getHarvestPhase(daysLeft);
                                            return (
                                                <tr
                                                    key={rep.id}
                                                    onClick={() =>
                                                        focusAreaOnMap(rep)
                                                    }
                                                    className="cursor-pointer transition hover:bg-[#EAF4FF]/40 dark:hover:bg-primary/10"
                                                >
                                                    <td className="px-4 py-2.5">
                                                        {rep.scope_level ===
                                                            'kecamatan' ||
                                                        !rep.desa ? (
                                                            <div className="space-y-0.5">
                                                                <span className="inline-flex rounded-md bg-[#EAF4FF] px-1.5 py-0.5 text-[10px] font-bold text-primary">
                                                                    {rep._reportCount
                                                                        ? `Rekap (${rep._reportCount} Laporan)`
                                                                        : 'Rekap Kecamatan'}
                                                                </span>
                                                                <p className="font-bold text-[#0F172A] dark:text-white">
                                                                    Kec.{' '}
                                                                    {
                                                                        rep.kecamatan
                                                                    }
                                                                </p>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <p className="font-bold text-[#0F172A] dark:text-white">
                                                                    {rep.desa}
                                                                </p>
                                                                <p className="text-[11px] text-slate-500">
                                                                    Kec.{' '}
                                                                    {
                                                                        rep.kecamatan
                                                                    }
                                                                </p>
                                                            </>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                                                        {rep.commodity_name}
                                                    </td>
                                                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                                        {formatDateId(
                                                            rep.planting_date,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-slate-800 dark:text-white">
                                                        {formatDateId(
                                                            rep.expected_harvest_date,
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <span
                                                            className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${phase.badgeClass}`}
                                                        >
                                                            {phase.shortLabel}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                                                        {formatNumber(
                                                            rep.planting_area_ha,
                                                        )}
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
                                                            ? formatNumber(
                                                                  rep.puso_area_ha,
                                                              )
                                                            : '-'}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    {filteredTableReports.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-4 py-8 text-center text-xs text-slate-500"
                                            >
                                                Tidak ada data desa yang cocok
                                                dengan pencarian atau filter.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {filteredTableReports.length > 0 && (
                            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:flex-row dark:border-border dark:bg-secondary/30">
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                    Menampilkan{' '}
                                    <strong className="text-[#0F172A] dark:text-white">
                                        {(safePage - 1) * perPage + 1}–
                                        {Math.min(
                                            safePage * perPage,
                                            filteredTableReports.length,
                                        )}
                                    </strong>{' '}
                                    dari{' '}
                                    <strong className="text-[#0F172A] dark:text-white">
                                        {filteredTableReports.length}
                                    </strong>{' '}
                                    laporan (Halaman {safePage} dari{' '}
                                    {totalPages})
                                </p>

                                <div className="flex flex-wrap items-center gap-1">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={safePage <= 1}
                                        onClick={() =>
                                            setCurrentPage((p) =>
                                                Math.max(1, p - 1),
                                            )
                                        }
                                        className="h-8 gap-1 rounded-lg px-2.5 text-xs"
                                    >
                                        <ChevronLeft className="size-3.5" />
                                        Sebelumnya
                                    </Button>

                                    {visiblePageNumbers.map((item, idx) =>
                                        item === 'ellipsis' ? (
                                            <span
                                                key={`ellipsis-${idx}`}
                                                className="px-1.5 text-xs text-slate-400"
                                            >
                                                …
                                            </span>
                                        ) : (
                                            <button
                                                key={item}
                                                type="button"
                                                onClick={() =>
                                                    setCurrentPage(item)
                                                }
                                                className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border px-2.5 text-xs font-semibold transition ${
                                                    item === safePage
                                                        ? 'border-primary bg-primary text-white shadow-xs'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-border dark:bg-card dark:text-slate-200'
                                                }`}
                                            >
                                                {item}
                                            </button>
                                        ),
                                    )}

                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={safePage >= totalPages}
                                        onClick={() =>
                                            setCurrentPage((p) =>
                                                Math.min(totalPages, p + 1),
                                            )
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
                </main>
            </PublicLayout>
        </>
    );
}
