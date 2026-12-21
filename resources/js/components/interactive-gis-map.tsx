import {
    Calendar,
    Eye,
    EyeOff,
    Filter,
    Globe,
    Layers,
    Loader2,
    LocateFixed,
    Map as MapIcon,
    MapPin,
    Maximize,
    Maximize2,
    Minimize,
    Satellite,
    SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    type GeoJsonFeature,
    type GeoJsonFeatureCollection,
    getFeaturesBoundingBox,
} from '@/lib/geo-utils';

interface LeafletMapInstance {
    setView: (
        center: [number, number],
        zoom: number,
        options?: { animate?: boolean; duration?: number },
    ) => void;
    flyTo: (
        center: [number, number],
        zoom: number,
        options?: { animate?: boolean; duration?: number },
    ) => void;
    fitBounds: (
        bounds: [[number, number], [number, number]],
        options?: {
            padding?: [number, number];
            maxZoom?: number;
            animate?: boolean;
            duration?: number;
        },
    ) => void;
    flyToBounds: (
        bounds: [[number, number], [number, number]],
        options?: {
            padding?: [number, number];
            maxZoom?: number;
            animate?: boolean;
            duration?: number;
        },
    ) => void;
    panTo: (
        latlng: [number, number],
        options?: { animate?: boolean; duration?: number },
    ) => void;
    getZoom: () => number;
    on: (
        event: string,
        handler: (e: { latlng: { lat: number; lng: number } }) => void,
    ) => void;
    off: (event: string) => void;
    remove: () => void;
    invalidateSize: (options?: { animate?: boolean }) => void;
    createPane: (name: string, container?: HTMLElement) => HTMLElement;
    getPane: (name: string) => HTMLElement | undefined;
}

interface LeafletLayerGroup {
    clearLayers: () => void;
    addTo: (map: LeafletMapInstance) => LeafletLayerGroup;
    remove: () => void;
}

interface LeafletCircleMarker {
    addTo: (group: LeafletLayerGroup) => LeafletCircleMarker;
    bindPopup: (
        html: string,
        options?: Record<string, unknown>,
    ) => LeafletCircleMarker;
    setPopupContent: (html: string) => LeafletCircleMarker;
    openPopup: () => LeafletCircleMarker;
    setLatLng: (latlng: [number, number]) => LeafletCircleMarker;
    on: (event: string, handler: (e: unknown) => void) => LeafletCircleMarker;
    remove: () => void;
}

interface LeafletCircle {
    addTo: (group: LeafletLayerGroup) => LeafletCircle;
    setLatLng: (latlng: [number, number]) => LeafletCircle;
    remove: () => void;
}

interface LeafletNamespace {
    map: (
        element: HTMLElement,
        options?: Record<string, unknown>,
    ) => LeafletMapInstance;
    tileLayer: (
        url: string,
        options?: Record<string, unknown>,
    ) => {
        addTo: (map: LeafletMapInstance) => void;
        remove: () => void;
    };
    layerGroup: () => LeafletLayerGroup;
    geoJSON: (
        data: unknown,
        options?: Record<string, unknown>,
    ) => {
        addTo: (group: LeafletLayerGroup) => void;
    };
    circleMarker: (
        latlng: [number, number],
        options?: Record<string, unknown>,
    ) => LeafletCircleMarker;
    circle: (
        latlng: [number, number],
        options?: Record<string, unknown>,
    ) => LeafletCircle;
    DomEvent?: {
        stopPropagation: (e: unknown) => void;
        stop: (e: unknown) => void;
    };
}

declare global {
    interface Window {
        L?: LeafletNamespace;
    }
}

export interface LayerLoadingProgress {
    type: 'LSD' | 'LP2B';
    percent: number;
    message: string;
}

export interface InteractiveGisMapProps {
    kecamatanGeoJson: GeoJsonFeatureCollection | null;
    desaGeoJson: GeoJsonFeatureCollection | null;
    lp2bGeoJson: GeoJsonFeatureCollection | null;
    lsdGeoJson: GeoJsonFeatureCollection | null;
    showLp2b: boolean;
    showLsd: boolean;
    showKecamatan: boolean;
    showDesa: boolean;
    selectedKecamatan: string;
    checkedCoordinate: { latitude: number; longitude: number } | null;
    checkSummaryHtml?: string;
    onSelectCoordinate?: (latitude: number, longitude: number) => void;
    autoCenterCheckedCoordinate?: boolean;
    initialView?: 'indonesia' | 'indramayu';
    heightClassName?: string;
    loadingLayer?: LayerLoadingProgress | null;

    // Fullscreen Filter Layer Controls:
    onToggleLp2b?: () => void;
    onToggleLsd?: () => void;
    onToggleKecamatan?: () => void;
    onToggleDesa?: () => void;
    onSelectKecamatan?: (kecamatan: string) => void;
    onSelectYear?: (year: number) => void;
    selectedYear?: number;
    availableYears?: number[];
    kecamatanOptions?: string[];
    loadingLp2b?: boolean;
    loadingLsd?: boolean;
    activeLp2bCount?: number;
    activeLsdCount?: number;
    totalLp2bPolygons?: number;
    totalLsdPolygons?: number;
    showBottomLegend?: boolean;
}

const INDONESIA_CENTER: [number, number] = [-2.5489, 118.0149];
const INDONESIA_ZOOM = 5;
const INDRAMAYU_CENTER: [number, number] = [-6.385, 108.22];
const INDRAMAYU_ZOOM = 10.25;

export default function InteractiveGisMap({
    kecamatanGeoJson,
    desaGeoJson,
    lp2bGeoJson,
    lsdGeoJson,
    showLp2b,
    showLsd,
    showKecamatan,
    showDesa,
    selectedKecamatan,
    checkedCoordinate,
    checkSummaryHtml,
    onSelectCoordinate,
    autoCenterCheckedCoordinate = false,
    initialView = 'indramayu',
    heightClassName = 'h-[560px] lg:h-[640px]',
    loadingLayer,
    onToggleLp2b,
    onToggleLsd,
    onToggleKecamatan,
    onToggleDesa,
    onSelectKecamatan,
    onSelectYear,
    selectedYear,
    availableYears = [],
    kecamatanOptions = [],
    loadingLp2b = false,
    loadingLsd = false,
    activeLp2bCount,
    activeLsdCount,
    totalLp2bPolygons,
    totalLsdPolygons,
    showBottomLegend = true,
}: InteractiveGisMapProps) {
    const fullscreenWrapperRef = useRef<HTMLDivElement | null>(null);
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapInstanceRef = useRef<LeafletMapInstance | null>(null);
    const tileLayerRef = useRef<{ remove: () => void } | null>(null);
    const labelLayerRef = useRef<{ remove: () => void } | null>(null);
    const layersGroupRef = useRef<LeafletLayerGroup | null>(null);
    const markerGroupRef = useRef<LeafletLayerGroup | null>(null);
    const activeMarkerRef = useRef<LeafletCircleMarker | null>(null);
    const activePulseCircleRef = useRef<LeafletCircle | null>(null);
    const lastMarkerCoordKeyRef = useRef<string | null>(null);
    const hasAutoFittedIndramayuRef = useRef<boolean>(false);
    const lastCenteredCoordRef = useRef<string | null>(null);

    const lastClickTimeRef = useRef<number>(0);
    const lastClickedCoordRef = useRef<string>('');

    const dispatchMapClick = useCallback((lat: number, lng: number) => {
        const now = Date.now();
        const coordKey = `${lat.toFixed(6)},${lng.toFixed(6)}`;

        // Debounce identical rapid clicks within 80ms (e.g. from polygon layer + map bubbling)
        if (
            now - lastClickTimeRef.current < 80 &&
            lastClickedCoordRef.current === coordKey
        ) {
            return;
        }

        lastClickTimeRef.current = now;
        lastClickedCoordRef.current = coordKey;

        if (onSelectCoordRef.current) {
            onSelectCoordRef.current(lat, lng);
        }
    }, []);

    const [fullscreenFiltersOpen, setFullscreenFiltersOpen] =
        useState<boolean>(true);
    const [fullscreenMapControlsOpen, setFullscreenMapControlsOpen] =
        useState<boolean>(false);

    const [leafletReady, setLeafletReady] = useState<boolean>(
        () => typeof window !== 'undefined' && Boolean(window.L),
    );
    // Default basemap is set to 'hybrid' (Satelit + Label)
    const [basemap, setBasemap] = useState<'osm' | 'satellite' | 'hybrid'>(
        'hybrid',
    );
    const [legendOpen, setLegendOpen] = useState<boolean>(true);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [activeView, setActiveView] = useState<'indonesia' | 'indramayu'>(
        initialView,
    );

    const onSelectCoordRef = useRef(onSelectCoordinate);
    useEffect(() => {
        onSelectCoordRef.current = onSelectCoordinate;
    }, [onSelectCoordinate]);

    // Detect Leaflet script load
    useEffect(() => {
        if (typeof window === 'undefined') {
            return;
        }
        if (window.L) {
            setLeafletReady(true);
            return;
        }

        const interval = window.setInterval(() => {
            if (window.L) {
                setLeafletReady(true);
                window.clearInterval(interval);
            }
        }, 150);

        return () => window.clearInterval(interval);
    }, []);

    // Initialize Leaflet Map with smooth, gradual zoom settings
    useEffect(() => {
        if (!leafletReady || !mapContainerRef.current || !window.L) {
            return;
        }

        if (mapInstanceRef.current) {
            return;
        }

        const L = window.L;
        const startCenter =
            initialView === 'indonesia' ? INDONESIA_CENTER : INDRAMAYU_CENTER;
        const startZoom =
            initialView === 'indonesia' ? INDONESIA_ZOOM : INDRAMAYU_ZOOM;

        const map = L.map(mapContainerRef.current, {
            center: startCenter,
            zoom: startZoom,
            zoomControl: true,
            zoomSnap: 0.25,
            zoomDelta: 0.5,
            wheelPxPerZoomLevel: 180,
            wheelDebounceTime: 60,
            zoomAnimation: true,
            preferCanvas: true,
        });

        // Layering Custom Panes:
        // zIndex 410: LSD & LP2B (Poligon Lahan Pertanian / Land-use)
        // zIndex 430: Batas Desa (Batas administrasi desa)
        // zIndex 450: Batas Kecamatan (Selalu di paling atas agar garis batas kecamatan tidak pernah tertutup oleh layer sawah)
        const landUsePane = map.createPane('landUsePane');
        landUsePane.style.zIndex = '410';

        const desaPane = map.createPane('desaPane');
        desaPane.style.zIndex = '430';

        const kecamatanPane = map.createPane('kecamatanPane');
        kecamatanPane.style.zIndex = '450';

        const layersGroup = L.layerGroup().addTo(map);
        const markerGroup = L.layerGroup().addTo(map);

        map.on('click', (event) => {
            const lat = Number(event.latlng.lat.toFixed(6));
            const lng = Number(event.latlng.lng.toFixed(6));
            dispatchMapClick(lat, lng);
        });

        mapInstanceRef.current = map;
        layersGroupRef.current = layersGroup;
        markerGroupRef.current = markerGroup;

        return () => {
            map.remove();
            mapInstanceRef.current = null;
            layersGroupRef.current = null;
            markerGroupRef.current = null;
            activeMarkerRef.current = null;
            activePulseCircleRef.current = null;
            lastMarkerCoordKeyRef.current = null;
            tileLayerRef.current = null;
            labelLayerRef.current = null;
        };
    }, [leafletReady, initialView, dispatchMapClick]);

    // Sync Fullscreen API state & recalculate Leaflet size when toggling fullscreen
    useEffect(() => {
        const handleFullscreenChange = () => {
            const isBrowserFs = Boolean(document.fullscreenElement);
            setIsFullscreen(isBrowserFs);
            if (isBrowserFs) {
                setFullscreenMapControlsOpen(false);
            }
            window.setTimeout(() => {
                mapInstanceRef.current?.invalidateSize({ animate: true });
            }, 100);
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isFullscreen) {
                setIsFullscreen(false);
                if (document.fullscreenElement) {
                    void document.exitFullscreen().catch(() => {});
                }
                window.setTimeout(() => {
                    mapInstanceRef.current?.invalidateSize({ animate: true });
                }, 100);
            }
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener(
                'fullscreenchange',
                handleFullscreenChange,
            );
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isFullscreen]);

    const handleToggleFullscreen = useCallback(async () => {
        const wrapper = fullscreenWrapperRef.current;
        if (!wrapper) {
            return;
        }

        if (!isFullscreen) {
            setIsFullscreen(true);
            setFullscreenMapControlsOpen(false);
            if (wrapper.requestFullscreen) {
                try {
                    await wrapper.requestFullscreen();
                } catch {
                    // Fallback to CSS fixed fullscreen if browser blocks requestFullscreen
                }
            }
        } else {
            setIsFullscreen(false);
            if (document.fullscreenElement && document.exitFullscreen) {
                try {
                    await document.exitFullscreen();
                } catch {
                    // Ignore
                }
            }
        }

        window.setTimeout(() => {
            mapInstanceRef.current?.invalidateSize({ animate: true });
        }, 120);
    }, [isFullscreen]);

    // Auto-fit Indramayu bounds on initial load when default view is Indramayu
    useEffect(() => {
        if (
            !leafletReady ||
            !mapInstanceRef.current ||
            !kecamatanGeoJson ||
            hasAutoFittedIndramayuRef.current ||
            initialView !== 'indramayu'
        ) {
            return;
        }

        const bbox = getFeaturesBoundingBox(kecamatanGeoJson.features);
        if (bbox) {
            hasAutoFittedIndramayuRef.current = true;
            const [minLng, minLat, maxLng, maxLat] = bbox;
            mapInstanceRef.current.fitBounds(
                [
                    [minLat, minLng],
                    [maxLat, maxLng],
                ],
                { padding: [24, 24], maxZoom: 10.75, animate: true },
            );
        }
    }, [leafletReady, kecamatanGeoJson, initialView]);

    // Switch Basemap (OpenStreetMap vs Satellite vs Hybrid)
    useEffect(() => {
        if (!leafletReady || !mapInstanceRef.current || !window.L) {
            return;
        }

        const L = window.L;
        if (tileLayerRef.current) {
            tileLayerRef.current.remove();
            tileLayerRef.current = null;
        }
        if (labelLayerRef.current) {
            labelLayerRef.current.remove();
            labelLayerRef.current = null;
        }

        const isSat = basemap === 'satellite' || basemap === 'hybrid';

        const tileUrl = isSat
            ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

        const attribution = isSat
            ? 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics'
            : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

        const tileLayer = L.tileLayer(tileUrl, {
            maxZoom: 19,
            attribution,
        });

        tileLayer.addTo(mapInstanceRef.current);
        tileLayerRef.current = tileLayer;

        if (basemap === 'hybrid') {
            const labelLayer = L.tileLayer(
                'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
                {
                    maxZoom: 19,
                },
            );
            labelLayer.addTo(mapInstanceRef.current);
            labelLayerRef.current = labelLayer;
        }
    }, [basemap, leafletReady]);

    // Filter features by selectedKecamatan if needed
    const filteredLp2bGeoJson = useMemo<GeoJsonFeatureCollection | null>(() => {
        if (!lp2bGeoJson) {
            return null;
        }
        if (!selectedKecamatan || selectedKecamatan === 'ALL') {
            return lp2bGeoJson;
        }
        return {
            type: 'FeatureCollection',
            features: lp2bGeoJson.features.filter((f) => {
                const kec = String(
                    f.properties?.KECAMATAN ??
                        f.properties?.nmkec ??
                        f.properties?.kecamatan ??
                        '',
                ).toUpperCase();
                return !kec || kec === selectedKecamatan.toUpperCase();
            }),
        };
    }, [lp2bGeoJson, selectedKecamatan]);

    const filteredLsdGeoJson = useMemo<GeoJsonFeatureCollection | null>(() => {
        if (!lsdGeoJson) {
            return null;
        }
        if (!selectedKecamatan || selectedKecamatan === 'ALL') {
            return lsdGeoJson;
        }
        return {
            type: 'FeatureCollection',
            features: lsdGeoJson.features.filter((f) => {
                const kec = String(
                    f.properties?.KECAMATAN ??
                        f.properties?.nmkec ??
                        f.properties?.kecamatan ??
                        '',
                ).toUpperCase();
                return !kec || kec === selectedKecamatan.toUpperCase();
            }),
        };
    }, [lsdGeoJson, selectedKecamatan]);

    // Render GeoJSON Layers (Kecamatan, Desa, LSD, LP2B)
    useEffect(() => {
        if (!leafletReady || !layersGroupRef.current || !window.L) {
            return;
        }

        const L = window.L;
        const group = layersGroupRef.current;
        group.clearLayers();

        const isSatelliteBg = basemap === 'satellite' || basemap === 'hybrid';

        // 1. LSD Layer (Lahan Sawah yang Dilindungi - Material AI Primary Blue #4285F4)
        if (showLsd && filteredLsdGeoJson) {
            L.geoJSON(filteredLsdGeoJson, {
                pane: 'landUsePane',
                style: () => ({
                    color: '#4285F4',
                    weight: 1.8,
                    fillColor: '#4285F4',
                    fillOpacity: isSatelliteBg ? 0.48 : 0.35,
                }),
                onEachFeature: (
                    feature: GeoJsonFeature,
                    layer: {
                        bindTooltip?: (
                            html: string,
                            options?: Record<string, unknown>,
                        ) => void;
                        on: (
                            ev: string,
                            cb: (e: {
                                latlng: { lat: number; lng: number };
                            }) => void,
                        ) => void;
                    },
                ) => {
                    const desa = String(
                        feature?.properties?.DESA ??
                            feature?.properties?.desa ??
                            '-',
                    );
                    const kec = String(
                        feature?.properties?.KECAMATAN ??
                            feature?.properties?.nmkec ??
                            '-',
                    );
                    const luas = String(
                        feature?.properties?.Luas_Ha ??
                            feature?.properties?.luas_ha ??
                            '-',
                    );
                    const tahun = String(
                        feature?.properties?.TAHUN_PETA ?? 'Aktif',
                    );

                    if (typeof layer.bindTooltip === 'function') {
                        layer.bindTooltip(
                            `<div style="font-family: Roboto, sans-serif; font-size: 11px;">
                                <strong style="color: #4285F4;">LSD (${tahun})</strong>: Desa ${desa}, Kec. ${kec}${luas !== '-' ? ` (${luas} Ha)` : ''}
                            </div>`,
                            { sticky: true, direction: 'top', opacity: 0.95 },
                        );
                    }

                    layer.on('click', (e) => {
                        dispatchMapClick(
                            Number(e.latlng.lat.toFixed(6)),
                            Number(e.latlng.lng.toFixed(6)),
                        );
                    });
                },
            }).addTo(group);
        }

        // 2. LP2B Layer (Lahan Pertanian Pangan Berkelanjutan - Material AI Supporting Green #34A853)
        if (showLp2b && filteredLp2bGeoJson) {
            L.geoJSON(filteredLp2bGeoJson, {
                pane: 'landUsePane',
                style: () => ({
                    color: '#34A853',
                    weight: 2,
                    fillColor: '#34A853',
                    fillOpacity: isSatelliteBg ? 0.55 : 0.45,
                }),
                onEachFeature: (
                    feature: GeoJsonFeature,
                    layer: {
                        bindTooltip?: (
                            html: string,
                            options?: Record<string, unknown>,
                        ) => void;
                        on: (
                            ev: string,
                            cb: (e: {
                                latlng: { lat: number; lng: number };
                            }) => void,
                        ) => void;
                    },
                ) => {
                    const desa = String(
                        feature?.properties?.DESA ??
                            feature?.properties?.desa ??
                            '-',
                    );
                    const kec = String(
                        feature?.properties?.KECAMATAN ??
                            feature?.properties?.nmkec ??
                            '-',
                    );
                    const luas = String(
                        feature?.properties?.Luas_Ha ??
                            feature?.properties?.luas_ha ??
                            '-',
                    );
                    const tahun = String(
                        feature?.properties?.TAHUN_PETA ?? 'Aktif',
                    );

                    if (typeof layer.bindTooltip === 'function') {
                        layer.bindTooltip(
                            `<div style="font-family: Roboto, sans-serif; font-size: 11px;">
                                <strong style="color: #1E7E34;">LP2B (${tahun})</strong>: Desa ${desa}, Kec. ${kec}${luas !== '-' ? ` (${luas} Ha)` : ''}
                            </div>`,
                            { sticky: true, direction: 'top', opacity: 0.95 },
                        );
                    }

                    layer.on('click', (e) => {
                        dispatchMapClick(
                            Number(e.latlng.lat.toFixed(6)),
                            Number(e.latlng.lng.toFixed(6)),
                        );
                    });
                },
            }).addTo(group);
        }

        // 3. Batas Desa Layer (Rendered in desaPane, above landUsePane)
        if (showDesa && desaGeoJson) {
            const desaFeatures =
                selectedKecamatan !== 'ALL'
                    ? {
                          type: 'FeatureCollection',
                          features: desaGeoJson.features.filter(
                              (f) =>
                                  String(
                                      f.properties?.KECAMATAN ?? '',
                                  ).toUpperCase() ===
                                  selectedKecamatan.toUpperCase(),
                          ),
                      }
                    : desaGeoJson;

            L.geoJSON(desaFeatures, {
                pane: 'desaPane',
                interactive: !showLsd && !showLp2b,
                style: () => ({
                    color: '#00BCD4',
                    weight: 1.5,
                    fillColor: '#00BCD4',
                    fillOpacity: showLsd || showLp2b ? 0 : 0.05,
                }),
                onEachFeature: (
                    feature: GeoJsonFeature,
                    layer: {
                        bindTooltip?: (
                            html: string,
                            options?: Record<string, unknown>,
                        ) => void;
                        on: (
                            ev: string,
                            cb: (e: {
                                latlng: { lat: number; lng: number };
                            }) => void,
                        ) => void;
                    },
                ) => {
                    const desa = String(feature?.properties?.DESA ?? '-');
                    const kec = String(feature?.properties?.KECAMATAN ?? '-');
                    const luas = String(feature?.properties?.Luas_Ha ?? '-');

                    if (typeof layer.bindTooltip === 'function') {
                        layer.bindTooltip(
                            `<div style="font-family: Roboto, sans-serif; font-size: 11px;">
                                <strong style="color: #00838F;">Desa ${desa}</strong>, Kec. ${kec}${luas !== '-' ? ` (${luas} Ha)` : ''}
                            </div>`,
                            { sticky: true, direction: 'top', opacity: 0.95 },
                        );
                    }

                    layer.on('click', (e) => {
                        dispatchMapClick(
                            Number(e.latlng.lat.toFixed(6)),
                            Number(e.latlng.lng.toFixed(6)),
                        );
                    });
                },
            }).addTo(group);
        }

        // 4. Batas Kecamatan Layer (Rendered in kecamatanPane, always on top of all layers)
        if (showKecamatan && kecamatanGeoJson) {
            L.geoJSON(kecamatanGeoJson, {
                pane: 'kecamatanPane',
                interactive: !showLsd && !showLp2b,
                style: (feature: GeoJsonFeature) => {
                    const nmkec = String(
                        feature?.properties?.nmkec ?? '',
                    ).toUpperCase();
                    const isSelected =
                        selectedKecamatan !== 'ALL' &&
                        nmkec === selectedKecamatan.toUpperCase();

                    return {
                        color: isSelected
                            ? '#FBBC05'
                            : isSatelliteBg
                              ? '#FDD663'
                              : '#3C4043',
                        weight: isSelected ? 3.8 : 2.2,
                        dashArray: isSelected ? undefined : '6, 5',
                        fillColor: isSelected ? '#FBBC05' : 'transparent',
                        fillOpacity: isSelected ? 0.15 : 0,
                    };
                },
                onEachFeature: (
                    feature: GeoJsonFeature,
                    layer: {
                        bindTooltip?: (
                            html: string,
                            options?: Record<string, unknown>,
                        ) => void;
                        on: (
                            ev: string,
                            cb: (e: {
                                latlng: { lat: number; lng: number };
                            }) => void,
                        ) => void;
                    },
                ) => {
                    const nmkec = String(
                        feature?.properties?.nmkec ?? 'Kecamatan',
                    );
                    const idkec = String(feature?.properties?.idkec ?? '-');

                    if (typeof layer.bindTooltip === 'function') {
                        layer.bindTooltip(
                            `<div style="font-family: Roboto, sans-serif; font-size: 11px;">
                                <strong>KEC. ${nmkec}</strong> (BPS: ${idkec})
                            </div>`,
                            { sticky: true, direction: 'top', opacity: 0.95 },
                        );
                    }

                    layer.on('click', (e) => {
                        dispatchMapClick(
                            Number(e.latlng.lat.toFixed(6)),
                            Number(e.latlng.lng.toFixed(6)),
                        );
                    });
                },
            }).addTo(group);
        }
    }, [
        leafletReady,
        kecamatanGeoJson,
        desaGeoJson,
        filteredLp2bGeoJson,
        filteredLsdGeoJson,
        showKecamatan,
        showDesa,
        showLp2b,
        showLsd,
        selectedKecamatan,
        basemap,
        dispatchMapClick,
    ]);

    // Smoothly zoom to selected Kecamatan when changed
    useEffect(() => {
        if (
            !leafletReady ||
            !mapInstanceRef.current ||
            !kecamatanGeoJson ||
            !selectedKecamatan
        ) {
            return;
        }

        if (selectedKecamatan === 'ALL') {
            return;
        }

        const matchedFeatures = kecamatanGeoJson.features.filter(
            (f) =>
                String(f.properties?.nmkec ?? '').toUpperCase() ===
                selectedKecamatan.toUpperCase(),
        );

        const bbox = getFeaturesBoundingBox(matchedFeatures);
        if (bbox) {
            const [minLng, minLat, maxLng, maxLat] = bbox;
            mapInstanceRef.current.flyToBounds(
                [
                    [minLat, minLng],
                    [maxLat, maxLng],
                ],
                {
                    padding: [36, 36],
                    maxZoom: 12.5,
                    animate: true,
                    duration: 1,
                },
            );
            setActiveView('indramayu');
        }
    }, [selectedKecamatan, kecamatanGeoJson, leafletReady]);

    // Render User Checked Coordinate Marker & Optional Smooth Pan to it
    useEffect(() => {
        if (!leafletReady || !markerGroupRef.current || !window.L) {
            return;
        }

        const L = window.L;
        const markerGroup = markerGroupRef.current;

        if (!checkedCoordinate) {
            if (activeMarkerRef.current) {
                activeMarkerRef.current.remove();
                activeMarkerRef.current = null;
            }
            if (activePulseCircleRef.current) {
                activePulseCircleRef.current.remove();
                activePulseCircleRef.current = null;
            }
            lastMarkerCoordKeyRef.current = null;
            lastCenteredCoordRef.current = null;
            return;
        }

        const { latitude, longitude } = checkedCoordinate;
        const coordKey = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;

        const popupContent =
            checkSummaryHtml ||
            `<div style="font-family: Roboto, sans-serif; min-width: 190px;">
                <div style="font-size: 11px; font-weight: 700; color: #EA4335; text-transform: uppercase;">Titik Koordinat Uji</div>
                <div style="font-size: 13px; font-weight: 600; color: #202124; margin-top: 4px; font-family: 'JetBrains Mono', monospace;">
                    ${latitude.toFixed(6)}, ${longitude.toFixed(6)}
                </div>
            </div>`;

        // Check if marker already exists on map
        if (activeMarkerRef.current && activePulseCircleRef.current) {
            if (lastMarkerCoordKeyRef.current !== coordKey) {
                // Coordinate actually changed -> update positions smoothly
                lastMarkerCoordKeyRef.current = coordKey;
                activePulseCircleRef.current.setLatLng([latitude, longitude]);
                activeMarkerRef.current.setLatLng([latitude, longitude]);
                activeMarkerRef.current.setPopupContent(popupContent);
                activeMarkerRef.current.openPopup();
            } else {
                // Same coordinate (e.g. checkSummaryHtml updated by server verification) -> update popup content only!
                activeMarkerRef.current.setPopupContent(popupContent);
            }
        } else {
            // First time creating marker: clear and create single authoritative pin
            markerGroup.clearLayers();
            lastMarkerCoordKeyRef.current = coordKey;

            // Outer decorative accuracy pulse ring (interactive: false so clicks pass through)
            const pulseCircle = L.circle([latitude, longitude], {
                radius: 250,
                color: '#EA4335',
                weight: 1.5,
                fillColor: '#EA4335',
                fillOpacity: 0.15,
            });
            pulseCircle.addTo(markerGroup);
            activePulseCircleRef.current = pulseCircle;

            // Pin center marker with autoPan: false so Leaflet never forcibly pans the viewport
            const centerMarker = L.circleMarker([latitude, longitude], {
                radius: 9,
                color: '#FFFFFF',
                weight: 2.5,
                fillColor: '#EA4335',
                fillOpacity: 1,
            });
            centerMarker
                .addTo(markerGroup)
                .bindPopup(popupContent, { autoPan: false })
                .openPopup();

            centerMarker.on('click', (e: unknown) => {
                if (window.L?.DomEvent) {
                    window.L.DomEvent.stopPropagation(e);
                }
            });

            activeMarkerRef.current = centerMarker;
        }

        // Only pan/center map if explicitly requested (e.g. from manual input form / GPS HP)
        if (
            autoCenterCheckedCoordinate &&
            mapInstanceRef.current &&
            lastCenteredCoordRef.current !== coordKey
        ) {
            lastCenteredCoordRef.current = coordKey;
            const currentZoom =
                typeof mapInstanceRef.current.getZoom === 'function'
                    ? mapInstanceRef.current.getZoom()
                    : 13.5;

            // Jika pengguna sudah melakukan zoom in (zoom >= 13.5), pertahankan zoom level saat ini (jangan zoom out)
            if (currentZoom >= 13.5) {
                mapInstanceRef.current.panTo([latitude, longitude], {
                    animate: true,
                    duration: 0.4,
                });
            } else {
                // Hanya perbesar jika posisi peta sebelumnya masih dalam overview jauh
                mapInstanceRef.current.flyTo([latitude, longitude], 13.5, {
                    animate: true,
                    duration: 0.8,
                });
            }
            setActiveView('indramayu');
        } else if (!autoCenterCheckedCoordinate) {
            lastCenteredCoordRef.current = coordKey;
        }
    }, [
        checkedCoordinate,
        checkSummaryHtml,
        leafletReady,
        autoCenterCheckedCoordinate,
    ]);

    const handleFocusIndonesia = () => {
        setActiveView('indonesia');
        if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo(INDONESIA_CENTER, INDONESIA_ZOOM, {
                animate: true,
                duration: 1.1,
            });
        }
    };

    const handleFocusIndramayu = () => {
        setActiveView('indramayu');
        if (!mapInstanceRef.current) {
            return;
        }
        if (kecamatanGeoJson) {
            const bbox = getFeaturesBoundingBox(kecamatanGeoJson.features);
            if (bbox) {
                const [minLng, minLat, maxLng, maxLat] = bbox;
                mapInstanceRef.current.flyToBounds(
                    [
                        [minLat, minLng],
                        [maxLat, maxLng],
                    ],
                    {
                        padding: [24, 24],
                        maxZoom: 10.75,
                        animate: true,
                        duration: 1,
                    },
                );
                return;
            }
        }
        mapInstanceRef.current.flyTo(INDRAMAYU_CENTER, INDRAMAYU_ZOOM, {
            animate: true,
            duration: 1,
        });
    };

    return (
        <div className="space-y-3">
            {/* Map Canvas Container with `isolate relative z-0` so Leaflet internal panes NEVER escape above sticky header or dropdowns */}
            <div
                ref={fullscreenWrapperRef}
                className={`isolate overflow-hidden border border-border bg-[#E8EEF5] dark:bg-[#1B1F24] ${
                    isFullscreen
                        ? 'fixed inset-0 z-[400] h-[100dvh] w-screen rounded-none border-0'
                        : `relative z-0 w-full rounded-[8px] ${heightClassName}`
                }`}
            >
                {/* Top Streaming Linear Progress Bar */}
                {loadingLayer && (
                    <div className="absolute top-0 right-0 left-0 z-[1002] h-1.5 overflow-hidden bg-muted/40">
                        <div
                            className="h-full rounded-r-full shadow-xs transition-all duration-300 ease-out"
                            style={{
                                width: `${Math.max(8, loadingLayer.percent)}%`,
                                backgroundColor:
                                    loadingLayer.type === 'LSD'
                                        ? '#4285F4'
                                        : '#34A853',
                            }}
                        />
                    </div>
                )}

                {/* Center-Top Floating Progress HUD Card */}
                {loadingLayer && (
                    <div className="shadow-material pointer-events-auto absolute top-16 left-1/2 z-[1001] flex -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-card/95 px-4 py-2 backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2">
                        <div
                            className="flex size-7 items-center justify-center rounded-full"
                            style={{
                                backgroundColor:
                                    loadingLayer.type === 'LSD'
                                        ? 'rgba(66, 133, 244, 0.15)'
                                        : 'rgba(52, 168, 83, 0.15)',
                                color:
                                    loadingLayer.type === 'LSD'
                                        ? '#4285F4'
                                        : '#34A853',
                            }}
                        >
                            <Loader2 className="size-4 animate-spin text-current" />
                        </div>

                        <div className="flex flex-col text-left">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-foreground">
                                    Memuat Data Layer {loadingLayer.type}
                                </span>
                                <span
                                    className="font-mono text-xs font-extrabold"
                                    style={{
                                        color:
                                            loadingLayer.type === 'LSD'
                                                ? '#4285F4'
                                                : '#34A853',
                                    }}
                                >
                                    {loadingLayer.percent}%
                                </span>
                            </div>
                            <span className="text-[11px] text-muted-foreground">
                                {loadingLayer.message}
                            </span>
                        </div>

                        <div className="ml-1 h-2 w-20 overflow-hidden rounded-full bg-secondary sm:w-28">
                            <div
                                className="h-full rounded-full transition-all duration-300 ease-out"
                                style={{
                                    width: `${loadingLayer.percent}%`,
                                    backgroundColor:
                                        loadingLayer.type === 'LSD'
                                            ? '#4285F4'
                                            : '#34A853',
                                }}
                            />
                        </div>
                    </div>
                )}

                {/* Unified Top Floating Controls Bar (Menyatukan Filter Layer di kiri & Kontrol Peta di kanan dalam satu flex container agar tidak bertumpuk) */}
                <div className="pointer-events-none absolute top-3 inset-x-3 z-[1000] flex flex-wrap items-start justify-between gap-2.5">
                    {/* Sisi Kiri: Filter Layer Peta (Hanya ditampilkan saat isFullscreen aktif) */}
                    {isFullscreen &&
                    (onToggleLp2b ||
                        onToggleLsd ||
                        onToggleKecamatan ||
                        onToggleDesa) ? (
                        <div className="shadow-material pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-[8px] border border-border bg-card/95 p-1.5 backdrop-blur-sm">
                            <button
                                type="button"
                                onClick={() =>
                                    setFullscreenFiltersOpen((prev) => !prev)
                                }
                                className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-xs font-semibold text-foreground hover:bg-secondary"
                                title={
                                    fullscreenFiltersOpen
                                        ? 'Sembunyikan Filter Layer'
                                        : 'Tampilkan Filter Layer'
                                }
                            >
                                <SlidersHorizontal className="size-3.5 text-primary" />
                                <span className="hidden sm:inline">
                                    Filter Layer:
                                </span>
                                {fullscreenFiltersOpen ? (
                                    <EyeOff className="size-3 text-muted-foreground" />
                                ) : (
                                    <Eye className="size-3 text-muted-foreground" />
                                )}
                            </button>

                            {fullscreenFiltersOpen && (
                                <>
                                    <div className="mx-0.5 h-4 w-px bg-border" />

                                    {/* Toggle LP2B */}
                                    {onToggleLp2b && (
                                        <button
                                            type="button"
                                            onClick={onToggleLp2b}
                                            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-all ${
                                                showLp2b
                                                    ? 'border-[#34A853] bg-[#34A853]/15 text-[#1E7E34] dark:text-[#81C995]'
                                                    : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            {loadingLp2b ? (
                                                <div className="flex items-center gap-1">
                                                    <Spinner className="size-3 text-[#34A853]" />
                                                    <span>LP2B</span>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="size-2 rounded-full bg-[#34A853]" />
                                                    <span>LP2B</span>
                                                    {activeLp2bCount !==
                                                        undefined && (
                                                        <span className="hidden font-mono text-[10px] opacity-80 xl:inline">
                                                            ({activeLp2bCount})
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </button>
                                    )}

                                    {/* Toggle LSD */}
                                    {onToggleLsd && (
                                        <button
                                            type="button"
                                            onClick={onToggleLsd}
                                            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-all ${
                                                showLsd
                                                    ? 'border-primary bg-primary/15 text-primary'
                                                    : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            {loadingLsd ? (
                                                <div className="flex items-center gap-1">
                                                    <Spinner className="size-3 text-primary" />
                                                    <span>LSD</span>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="size-2 rounded-full bg-primary" />
                                                    <span>LSD</span>
                                                    {activeLsdCount !==
                                                        undefined && (
                                                        <span className="hidden font-mono text-[10px] opacity-80 xl:inline">
                                                            ({activeLsdCount})
                                                        </span>
                                                    )}
                                                </>
                                            )}
                                        </button>
                                    )}

                                    {/* Toggle Batas Kecamatan */}
                                    {onToggleKecamatan && (
                                        <button
                                            type="button"
                                            onClick={onToggleKecamatan}
                                            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-all ${
                                                showKecamatan
                                                    ? 'border-[#FBBC05] bg-[#FBBC05]/20 text-[#B06000] dark:text-[#FDD663]'
                                                    : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <span className="size-2 rounded-full bg-[#FBBC05]" />
                                            <span>Kecamatan</span>
                                        </button>
                                    )}

                                    {/* Toggle Batas Desa */}
                                    {onToggleDesa && (
                                        <button
                                            type="button"
                                            onClick={onToggleDesa}
                                            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-all ${
                                                showDesa
                                                    ? 'border-[#00BCD4] bg-[#00BCD4]/20 text-[#00838F] dark:text-[#4DD0E1]'
                                                    : 'border-border bg-secondary text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <span className="size-2 rounded-full bg-[#00BCD4]" />
                                            <span>Desa</span>
                                        </button>
                                    )}

                                    {/* Filter Kecamatan Dropdown */}
                                    {onSelectKecamatan &&
                                        kecamatanOptions.length > 0 && (
                                            <div className="mx-0.5">
                                                <Select
                                                    value={selectedKecamatan}
                                                    onValueChange={
                                                        onSelectKecamatan
                                                    }
                                                >
                                                    <SelectTrigger
                                                        aria-label="Filter Kecamatan"
                                                        className="h-7.5 w-[125px] text-xs sm:w-[150px]"
                                                    >
                                                        <Filter className="mr-1 size-3 text-muted-foreground" />
                                                        <SelectValue placeholder="Kecamatan" />
                                                    </SelectTrigger>
                                                    <SelectContent
                                                        container={
                                                            fullscreenWrapperRef.current
                                                        }
                                                    >
                                                        <SelectItem value="ALL">
                                                            Semua Kecamatan
                                                        </SelectItem>
                                                        {kecamatanOptions.map(
                                                            (kec) => (
                                                                <SelectItem
                                                                    key={kec}
                                                                    value={kec}
                                                                >
                                                                    Kec. {kec}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}

                                    {/* Filter Tahun Dropdown */}
                                    {onSelectYear &&
                                        availableYears.length > 0 && (
                                            <div className="mx-0.5">
                                                <Select
                                                    value={String(selectedYear)}
                                                    onValueChange={(val) =>
                                                        onSelectYear(
                                                            Number(val),
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        aria-label="Filter Tahun Peta"
                                                        className="h-7.5 w-[85px] font-mono text-xs"
                                                    >
                                                        <Calendar className="mr-1 size-3 text-primary" />
                                                        <SelectValue placeholder="Tahun" />
                                                    </SelectTrigger>
                                                    <SelectContent
                                                        container={
                                                            fullscreenWrapperRef.current
                                                        }
                                                    >
                                                        {availableYears.map(
                                                            (yr) => (
                                                                <SelectItem
                                                                    key={yr}
                                                                    value={String(
                                                                        yr,
                                                                    )}
                                                                >
                                                                    Peta {yr}
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                </>
                            )}
                        </div>
                    ) : (
                        <div />
                    )}

                    {/* Sisi Kanan: Map View & Basemap & Fullscreen Controls */}
                    <div className="shadow-material pointer-events-auto ml-auto flex flex-wrap items-center gap-1.5 rounded-[8px] border border-border bg-card/95 p-1.5 backdrop-blur-sm">
                        {/* Tombol Minimize / Expand Kontrol Tampilan Peta saat Fullscreen */}
                        {isFullscreen && (
                            <button
                                type="button"
                                onClick={() =>
                                    setFullscreenMapControlsOpen(
                                        (prev) => !prev,
                                    )
                                }
                                className="inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 text-xs font-semibold text-foreground hover:bg-secondary transition-all"
                                title={
                                    fullscreenMapControlsOpen
                                        ? 'Sembunyikan Kontrol Tampilan Peta'
                                        : 'Tampilkan Kontrol Tampilan Peta'
                                }
                            >
                                <Layers className="size-3.5 text-primary" />
                                <span className="hidden sm:inline">
                                    Kontrol Peta:
                                </span>
                                {fullscreenMapControlsOpen ? (
                                    <EyeOff className="size-3 text-muted-foreground" />
                                ) : (
                                    <Eye className="size-3 text-muted-foreground" />
                                )}
                            </button>
                        )}

                        {/* Kontrol Wilayah Indramayu, Seluruh Indonesia, & Basemap (bisa diminimize saat fullscreen) */}
                        {(!isFullscreen || fullscreenMapControlsOpen) && (
                            <>
                                {isFullscreen && (
                                    <div className="mx-0.5 h-4 w-px bg-border" />
                                )}

                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        activeView === 'indramayu'
                                            ? 'default'
                                            : 'ghost'
                                    }
                                    onClick={handleFocusIndramayu}
                                    className="h-8 gap-1.5 px-2 text-xs"
                                >
                                    <Maximize2 className="size-3.5" />
                                    <span className="hidden xl:inline">
                                        Wilayah{' '}
                                    </span>
                                    Indramayu
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                        activeView === 'indonesia'
                                            ? 'default'
                                            : 'ghost'
                                    }
                                    onClick={handleFocusIndonesia}
                                    className="h-8 gap-1.5 px-2 text-xs"
                                >
                                    <Globe className="size-3.5" />
                                    <span className="hidden xl:inline">
                                        Seluruh{' '}
                                    </span>
                                    Indonesia
                                </Button>

                                <div className="mx-0.5 h-5 w-px bg-border" />

                                {/* Basemap Switcher */}
                                <div className="inline-flex items-center rounded-[6px] border border-border bg-secondary p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setBasemap('osm')}
                                        className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-xs font-medium transition-all ${
                                            basemap === 'osm'
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                        title="Peta Jalan (OpenStreetMap)"
                                    >
                                        <MapIcon className="size-3.5" />
                                        <span className="hidden sm:inline">
                                            Peta{' '}
                                        </span>
                                        Jalan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBasemap('satellite')}
                                        className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-xs font-medium transition-all ${
                                            basemap === 'satellite'
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                        title="Citra Satelit"
                                    >
                                        <Satellite className="size-3.5" />
                                        <span className="hidden sm:inline">
                                            Peta{' '}
                                        </span>
                                        Satelit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBasemap('hybrid')}
                                        className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-1 text-xs font-medium transition-all ${
                                            basemap === 'hybrid'
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                        title="Satelit dengan Batas dan Label Tempat"
                                    >
                                        <Layers className="size-3.5" />
                                        <span className="hidden md:inline">
                                            Satelit +{' '}
                                        </span>
                                        Label
                                    </button>
                                </div>
                            </>
                        )}

                        <div className="mx-0.5 h-5 w-px bg-border" />

                        {/* Fullscreen Toggle Button */}
                        <Button
                            type="button"
                            size="sm"
                            variant={isFullscreen ? 'default' : 'outline'}
                            onClick={() => void handleToggleFullscreen()}
                            className="h-8 gap-1.5 px-2.5 text-xs"
                            title={
                                isFullscreen
                                    ? 'Keluar Layar Penuh (Esc)'
                                    : 'Tampilkan Peta Layar Penuh'
                            }
                        >
                            {isFullscreen ? (
                                <>
                                    <Minimize className="size-3.5" />
                                    <span className="hidden sm:inline">
                                        Keluar{' '}
                                    </span>
                                    Full Screen
                                </>
                            ) : (
                                <>
                                    <Maximize className="size-3.5" />
                                    Full Screen
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                {/* Bottom-Left Floating Map Legend (z-[1000] inside isolated container so it is always visible above map tiles & polygons) */}
                <div className="shadow-material pointer-events-auto absolute bottom-3 left-3 z-[1000] w-[285px] rounded-[8px] border border-border bg-card/95 p-3 backdrop-blur-sm">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <Layers className="size-4 text-primary" />
                            <span className="text-xs font-bold tracking-wider text-foreground uppercase">
                                Legenda Peta Spasial
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setLegendOpen((prev) => !prev)}
                            className="inline-flex size-6 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-secondary hover:text-foreground"
                            title={
                                legendOpen
                                    ? 'Sembunyikan Legenda'
                                    : 'Tampilkan Legenda'
                            }
                        >
                            {legendOpen ? (
                                <EyeOff className="size-3.5" />
                            ) : (
                                <Eye className="size-3.5" />
                            )}
                        </button>
                    </div>

                    {legendOpen && (
                        <div className="mt-2.5 space-y-2 border-t border-border pt-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-block size-3.5 rounded-[3px] border border-[#34A853] bg-[#34A853]/55" />
                                    <span className="font-medium text-foreground">
                                        Kawasan LP2B
                                    </span>
                                </div>
                                <span
                                    className={`font-mono text-[10px] font-semibold ${
                                        loadingLayer?.type === 'LP2B'
                                            ? 'animate-pulse font-bold text-[#34A853]'
                                            : showLp2b
                                              ? 'text-[#34A853]'
                                              : 'text-muted-foreground'
                                    }`}
                                >
                                    {loadingLayer?.type === 'LP2B'
                                        ? `MEMUAT (${loadingLayer.percent}%)`
                                        : showLp2b
                                          ? 'AKTIF'
                                          : 'NONAKTIF'}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-block size-3.5 rounded-[3px] border border-[#4285F4] bg-[#4285F4]/50" />
                                    <span className="font-medium text-foreground">
                                        Kawasan LSD (Sawah Dilindungi)
                                    </span>
                                </div>
                                <span
                                    className={`font-mono text-[10px] font-semibold ${
                                        loadingLayer?.type === 'LSD'
                                            ? 'animate-pulse font-bold text-primary'
                                            : showLsd
                                              ? 'text-primary'
                                              : 'text-muted-foreground'
                                    }`}
                                >
                                    {loadingLayer?.type === 'LSD'
                                        ? `MEMUAT (${loadingLayer.percent}%)`
                                        : showLsd
                                          ? 'AKTIF'
                                          : 'NONAKTIF'}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-block size-3.5 rounded-[3px] border-2 border-dashed border-[#FBBC05] bg-[#FBBC05]/20" />
                                    <span className="text-muted-foreground">
                                        Batas Kecamatan (31 Kec)
                                    </span>
                                </div>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                    {showKecamatan ? 'AKTIF' : 'NONAKTIF'}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-block size-3.5 rounded-[3px] border border-[#00BCD4] bg-[#00BCD4]/20" />
                                    <span className="text-muted-foreground">
                                        Batas Wilayah Desa
                                    </span>
                                </div>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                    {showDesa ? 'AKTIF' : 'NONAKTIF'}
                                </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex size-3.5 items-center justify-center rounded-full border-2 border-white bg-[#EA4335] shadow-xs" />
                                    <span className="font-medium text-foreground">
                                        Titik Koordinat Lokasi
                                    </span>
                                </div>
                                <span className="font-mono text-[10px] font-semibold text-[#EA4335]">
                                    {checkedCoordinate ? 'TERDETEKSI' : 'SIAP'}
                                </span>
                            </div>

                            <div className="mt-1.5 flex items-center gap-1.5 rounded-[6px] bg-secondary px-2 py-1 text-[11px] text-muted-foreground">
                                <LocateFixed className="size-3 shrink-0 text-primary" />
                                <span>
                                    Klik langsung pada peta untuk cek lokasi
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Leaflet Container */}
                <div ref={mapContainerRef} className="relative z-0 size-full" />

                {/* Offline / Initial Vector Fallback if Leaflet CDN is still loading */}
                {!leafletReady && (
                    <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-[#E8EEF5] p-6 text-center dark:bg-[#1B1F24]">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <MapPin className="size-6" />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                            Memuat Kanvas Peta Spasial Kabupaten Indramayu &
                            Indonesia...
                        </p>
                        <p className="mt-1 max-w-md text-xs text-muted-foreground">
                            Pengecekan koordinat mandiri LP2B, LSD, Kecamatan,
                            dan Desa tetap dapat digunakan secara langsung.
                        </p>
                    </div>
                )}
            </div>

            {/* Persistent Bottom Legend Bar (Always visible below the map canvas when enabled) */}
            {showBottomLegend && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-secondary/60 px-4 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                        <span className="font-semibold tracking-wider text-foreground uppercase">
                            Keterangan Legenda:
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <span className="size-3 rounded-[3px] border border-[#34A853] bg-[#34A853]/65" />
                            Kawasan LP2B (Lahan Pertanian Pangan Berkelanjutan)
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <span className="size-3 rounded-[3px] border border-[#4285F4] bg-[#4285F4]/65" />
                            Kawasan LSD (Lahan Sawah yang Dilindungi)
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <span className="size-3 rounded-[3px] border-2 border-dashed border-[#FBBC05] bg-[#FBBC05]/20" />
                            Batas Kecamatan
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <span className="size-3 rounded-[3px] border border-[#00BCD4] bg-[#00BCD4]/25" />
                            Batas Desa
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <span className="size-3 rounded-full border-2 border-white bg-[#EA4335] shadow-xs" />
                            Titik Koordinat Dicek
                        </span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                        Mode Peta:{' '}
                        {basemap === 'osm'
                            ? 'Peta Jalan (OSM)'
                            : basemap === 'satellite'
                              ? 'Citra Satelit'
                              : 'Satelit + Label'}
                    </span>
                </div>
            )}
        </div>
    );
}
