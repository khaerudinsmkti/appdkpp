export type Position = [number, number] | [number, number, number];

export type PolygonCoordinates = Position[][];
export type MultiPolygonCoordinates = Position[][][];

export type GeoJsonGeometry =
    | {
          type: 'Polygon';
          coordinates: PolygonCoordinates;
      }
    | {
          type: 'MultiPolygon';
          coordinates: MultiPolygonCoordinates;
      };

export type GeoJsonPropertyMap = Record<
    string,
    string | number | boolean | null | undefined
>;

export interface GeoJsonFeature {
    type: 'Feature';
    properties: GeoJsonPropertyMap | null;
    geometry: GeoJsonGeometry | null;
}

export interface GeoJsonFeatureCollection {
    type: 'FeatureCollection';
    features: GeoJsonFeature[];
}

export interface SpatialMapItem {
    id: number;
    type: 'LP2B' | 'LSD';
    year: number;
    kecamatan: string;
    name: string;
    description: string | null;
    original_filename?: string | null;
    file_extension?: string;
    feature_count: number;
    total_area_ha: number | null;
    bbox: [number, number, number, number] | null;
    is_active?: boolean;
    uploader_name?: string;
    updated_at?: string;
    geojson_url: string;
    download_url?: string;
}

export interface CoordinateCheckResult {
    coordinate: {
        latitude: number;
        longitude: number;
    };
    year: number;
    in_indramayu: boolean;
    kecamatan: GeoJsonPropertyMap | null;
    desa: GeoJsonPropertyMap | null;
    lp2b: {
        inside: boolean;
        map_name: string | null;
        kecamatan?: string | null;
        year: number | null;
        properties: GeoJsonPropertyMap | null;
    };
    lsd: {
        inside: boolean;
        map_name: string | null;
        kecamatan?: string | null;
        year: number | null;
        properties: GeoJsonPropertyMap | null;
    };
}

/**
 * Ray-casting algorithm to check if (latitude, longitude) is inside a linear ring of [lng, lat] points.
 */
export function isPointInLinearRing(
    latitude: number,
    longitude: number,
    ring: Position[],
): boolean {
    if (!Array.isArray(ring) || ring.length < 3) {
        return false;
    }

    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const pi = ring[i];
        const pj = ring[j];
        if (!Array.isArray(pi) || !Array.isArray(pj)) {
            continue;
        }

        const xi = Number(pi[0]);
        const yi = Number(pi[1]);
        const xj = Number(pj[0]);
        const yj = Number(pj[1]);

        const intersect =
            yi > latitude !== yj > latitude &&
            longitude < ((xj - xi) * (latitude - yi)) / (yj - yi || 1e-12) + xi;

        if (intersect) {
            inside = !inside;
        }
    }

    return inside;
}

/**
 * Check if point is inside outer ring and not inside any interior hole rings.
 */
export function isPointInPolygonRings(
    latitude: number,
    longitude: number,
    rings: PolygonCoordinates,
): boolean {
    if (!Array.isArray(rings) || rings.length === 0) {
        return false;
    }

    if (!isPointInLinearRing(latitude, longitude, rings[0])) {
        return false;
    }

    for (let i = 1; i < rings.length; i++) {
        if (isPointInLinearRing(latitude, longitude, rings[i])) {
            return false;
        }
    }

    return true;
}

/**
 * Check if (latitude, longitude) falls inside a Polygon or MultiPolygon geometry.
 */
export function isPointInGeometry(
    latitude: number,
    longitude: number,
    geometry: GeoJsonGeometry | null | undefined,
): boolean {
    if (!geometry || !Array.isArray(geometry.coordinates)) {
        return false;
    }

    if (geometry.type === 'Polygon') {
        return isPointInPolygonRings(latitude, longitude, geometry.coordinates);
    }

    if (geometry.type === 'MultiPolygon') {
        for (const polygonRings of geometry.coordinates) {
            if (isPointInPolygonRings(latitude, longitude, polygonRings)) {
                return true;
            }
        }
    }

    return false;
}

/**
 * Find the first feature in a GeoJSON FeatureCollection that contains (latitude, longitude).
 */
export function findMatchingFeatureProperties(
    latitude: number,
    longitude: number,
    collection: GeoJsonFeatureCollection | null | undefined,
): GeoJsonPropertyMap | null {
    if (!collection || !Array.isArray(collection.features)) {
        return null;
    }

    for (const feature of collection.features) {
        if (
            feature &&
            feature.geometry &&
            isPointInGeometry(latitude, longitude, feature.geometry)
        ) {
            return feature.properties ?? {};
        }
    }

    return null;
}

/**
 * Extract [minLng, minLat, maxLng, maxLat] bounding box from a feature or feature collection.
 */
export function getFeaturesBoundingBox(
    features: GeoJsonFeature[],
): [number, number, number, number] | null {
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;

    const visitCoords = (coords: unknown): void => {
        if (!Array.isArray(coords)) {
            return;
        }
        if (
            coords.length >= 2 &&
            typeof coords[0] === 'number' &&
            typeof coords[1] === 'number'
        ) {
            const lng = coords[0];
            const lat = coords[1];
            if (Number.isFinite(lng) && Number.isFinite(lat)) {
                minLng = Math.min(minLng, lng);
                minLat = Math.min(minLat, lat);
                maxLng = Math.max(maxLng, lng);
                maxLat = Math.max(maxLat, lat);
            }
            return;
        }
        for (const item of coords) {
            visitCoords(item);
        }
    };

    for (const feature of features) {
        if (feature?.geometry?.coordinates) {
            visitCoords(feature.geometry.coordinates);
        }
    }

    if (
        !Number.isFinite(minLng) ||
        !Number.isFinite(minLat) ||
        !Number.isFinite(maxLng) ||
        !Number.isFinite(maxLat)
    ) {
        return null;
    }

    return [minLng, minLat, maxLng, maxLat];
}

/**
 * Parse a combined coordinate string like "-6.3275, 108.3249" into { latitude, longitude }.
 */
export function parseCombinedCoordinate(
    raw: string,
): { latitude: number; longitude: number } | null {
    const cleaned = raw.trim().replace(/[()]/g, '');
    const parts = cleaned.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 2) {
        return null;
    }

    const first = Number(parts[0]);
    const second = Number(parts[1]);

    if (!Number.isFinite(first) || !Number.isFinite(second)) {
        return null;
    }

    // If user pasted [lng, lat] where first is ~108 and second is ~-6, swap automatically
    if (Math.abs(first) > 90 && Math.abs(second) <= 90) {
        return { latitude: second, longitude: first };
    }

    if (Math.abs(first) <= 90 && Math.abs(second) <= 180) {
        return { latitude: first, longitude: second };
    }

    return null;
}
