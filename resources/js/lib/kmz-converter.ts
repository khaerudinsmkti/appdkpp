import {
    findMatchingFeatureProperties,
    type GeoJsonFeature,
    type GeoJsonFeatureCollection,
    type GeoJsonGeometry,
    type GeoJsonPropertyMap,
    getFeaturesBoundingBox,
    type Position,
} from '@/lib/geo-utils';

export interface ConvertedSpatialFileResult {
    geojson: GeoJsonFeatureCollection;
    feature_count: number;
    total_area_ha: number;
    bbox: [number, number, number, number] | null;
    source_format: 'KMZ' | 'KML' | 'GEOJSON';
    converted_filename: string;
    detected_kecamatan: string | null;
}

/**
 * Convert a client-side File (.kmz, .kml, .geojson, or .json) into a normalized GeoJSON FeatureCollection
 * directly in the browser without requiring a multipart file upload to the server.
 */
export async function convertSpatialFileInBrowser(
    file: File,
    fallbackKecamatan?: string,
): Promise<ConvertedSpatialFileResult> {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    const isZipMagic =
        bytes.length >= 4 &&
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        bytes[2] === 0x03 &&
        bytes[3] === 0x04;

    let rawGeoJson: GeoJsonFeatureCollection;
    let sourceFormat: 'KMZ' | 'KML' | 'GEOJSON';

    if (ext === 'kmz' || isZipMagic) {
        const kmlTexts = await extractKmlStringsFromKmzBuffer(bytes);
        const mergedFeatures: GeoJsonFeature[] = [];

        for (const kmlText of kmlTexts) {
            const parsed = parseKmlStringToGeoJson(kmlText);
            for (const f of parsed.features) {
                mergedFeatures.push(f);
            }
        }

        if (mergedFeatures.length === 0) {
            throw new Error(
                'File KMZ tidak mengandung poligon lahan (Polygon / MultiGeometry) yang valid.',
            );
        }

        rawGeoJson = {
            type: 'FeatureCollection',
            features: mergedFeatures,
        };
        sourceFormat = 'KMZ';
    } else {
        const text = new TextDecoder('utf-8')
            .decode(bytes)
            .replace(/^\uFEFF/, '')
            .trim();

        if (!text) {
            throw new Error('Isi file spasial kosong atau tidak dapat dibaca.');
        }

        const isXml =
            ext === 'kml' ||
            text.startsWith('<?xml') ||
            text.startsWith('<kml') ||
            text.slice(0, 512).includes('<kml');

        if (isXml) {
            rawGeoJson = parseKmlStringToGeoJson(text);
            sourceFormat = 'KML';
        } else {
            rawGeoJson = parseRawJsonToFeatureCollection(text);
            sourceFormat = 'GEOJSON';
        }
    }

    const analysis = normalizeAndAnalyzeFeatures(
        rawGeoJson.features,
        fallbackKecamatan,
    );

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'peta_konversi';
    const convertedFilename = `${baseName
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')}.geojson`;

    return {
        geojson: {
            type: 'FeatureCollection',
            features: analysis.features,
        },
        feature_count: analysis.features.length,
        total_area_ha: analysis.totalAreaHa,
        bbox: analysis.bbox,
        source_format: sourceFormat,
        converted_filename: convertedFilename,
        detected_kecamatan: analysis.detectedKecamatan,
    };
}

/**
 * Extract all .kml text entries from a KMZ (ZIP) Uint8Array using Central Directory headers
 * and standard Web DecompressionStream('deflate-raw').
 */
async function extractKmlStringsFromKmzBuffer(
    bytes: Uint8Array,
): Promise<string[]> {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end of the file
    let eocdOffset = -1;
    const minEocdOffset = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minEocdOffset; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }

    if (eocdOffset === -1) {
        throw new Error('File KMZ rusak atau bukan arsip ZIP/KMZ yang valid.');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const centralDirOffset = view.getUint32(eocdOffset + 16, true);

    let ptr = centralDirOffset;
    const kmlEntries: { name: string; content: string }[] = [];

    for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
        const sig = view.getUint32(ptr, true);
        if (sig !== 0x02014b50) {
            break;
        }

        const compressionMethod = view.getUint16(ptr + 10, true);
        const compressedSize = view.getUint32(ptr + 20, true);
        const fileNameLen = view.getUint16(ptr + 28, true);
        const extraLen = view.getUint16(ptr + 30, true);
        const commentLen = view.getUint16(ptr + 32, true);
        const localHeaderOffset = view.getUint32(ptr + 42, true);

        const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + fileNameLen);
        const entryName = new TextDecoder('utf-8').decode(nameBytes);

        ptr += 46 + fileNameLen + extraLen + commentLen;

        if (!entryName.toLowerCase().endsWith('.kml')) {
            continue;
        }

        if (
            localHeaderOffset + 30 > bytes.length ||
            view.getUint32(localHeaderOffset, true) !== 0x04034b50
        ) {
            continue;
        }

        const localNameLen = view.getUint16(localHeaderOffset + 26, true);
        const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const compressedSlice = bytes.subarray(
            dataStart,
            dataStart + compressedSize,
        );

        let kmlBytes: Uint8Array;
        if (compressionMethod === 0) {
            kmlBytes = compressedSlice;
        } else if (compressionMethod === 8) {
            kmlBytes = await inflateRawBytes(compressedSlice);
        } else {
            throw new Error(
                `Metode kompresi ZIP (${compressionMethod}) pada KMZ tidak didukung.`,
            );
        }

        const kmlString = new TextDecoder('utf-8')
            .decode(kmlBytes)
            .replace(/^\uFEFF/, '')
            .trim();

        if (kmlString) {
            kmlEntries.push({ name: entryName, content: kmlString });
        }
    }

    if (kmlEntries.length === 0) {
        throw new Error(
            'File KMZ tidak memiliki dokumen KML (.kml) di dalamnya.',
        );
    }

    // Prioritize doc.kml first
    kmlEntries.sort((a, b) => {
        const aIsDoc = a.name.toLowerCase().endsWith('doc.kml') ? 0 : 1;
        const bIsDoc = b.name.toLowerCase().endsWith('doc.kml') ? 0 : 1;
        return aIsDoc - bIsDoc;
    });

    return kmlEntries.map((e) => e.content);
}

/**
 * Decompress raw DEFLATE bytes using the browser's native DecompressionStream('deflate-raw').
 */
async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    void writer.write(new Uint8Array(compressed));
    void writer.close();

    const response = new Response(ds.readable);
    const buffer = await response.arrayBuffer();
    return new Uint8Array(buffer);
}

/**
 * Parse a KML XML string into a GeoJSON FeatureCollection, separating administrative reference
 * boundaries from actual land polygons if both exist in the KML.
 */
export function parseKmlStringToGeoJson(
    kmlXml: string,
): GeoJsonFeatureCollection {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(kmlXml, 'text/xml');

    const placemarks = Array.from(xmlDoc.getElementsByTagName('Placemark'));
    const allFeatures: GeoJsonFeature[] = [];

    for (const placemark of placemarks) {
        const properties = extractPlacemarkProperties(placemark);
        const polygons = extractPlacemarkPolygons(placemark);

        if (polygons.length === 0) {
            continue;
        }

        const geometry: GeoJsonGeometry =
            polygons.length === 1
                ? { type: 'Polygon', coordinates: polygons[0] }
                : { type: 'MultiPolygon', coordinates: polygons };

        allFeatures.push({
            type: 'Feature',
            properties,
            geometry,
        });
    }

    if (allFeatures.length === 0) {
        throw new Error(
            'Tidak ditemukan poligon lahan (Polygon / MultiGeometry) di dalam dokumen KML/KMZ.',
        );
    }

    // Check if the KML includes both administrative reference boundaries (REMARK="Wilayah Administrasi...")
    // and actual LSD / LP2B land polygons (as in ArcGIS/QGIS exports like LSD_Kecamatan_Arahan.kmz)
    const adminBoundaryFeatures: GeoJsonFeature[] = [];
    const landFeatures: GeoJsonFeature[] = [];

    for (const feature of allFeatures) {
        const remark = String(feature.properties?.REMARK ?? '').trim();
        if (remark.toLowerCase().includes('wilayah administrasi')) {
            adminBoundaryFeatures.push(feature);
        } else {
            landFeatures.push(feature);
        }
    }

    if (adminBoundaryFeatures.length > 0 && landFeatures.length > 0) {
        const adminCollection: GeoJsonFeatureCollection = {
            type: 'FeatureCollection',
            features: adminBoundaryFeatures,
        };

        // Detect default Kecamatan from the admin boundary features
        let adminKecamatan: string | null = null;
        for (const adminFeat of adminBoundaryFeatures) {
            const kec = String(
                adminFeat.properties?.KECAMATAN ??
                    adminFeat.properties?.WADMKC ??
                    '',
            ).trim();
            if (kec) {
                adminKecamatan = kec.toUpperCase();
                break;
            }
        }

        // Spatially enrich each LSD/LP2B polygon with DESA & KECAMATAN from the admin boundary polygons
        for (const landFeat of landFeatures) {
            const props = landFeat.properties ?? {};
            if (adminKecamatan && !props.KECAMATAN) {
                props.KECAMATAN = adminKecamatan;
            }

            if (!props.DESA && landFeat.geometry) {
                const samplePt = getGeometrySamplePoint(landFeat.geometry);
                if (samplePt) {
                    const matchedAdmin = findMatchingFeatureProperties(
                        samplePt.lat,
                        samplePt.lng,
                        adminCollection,
                    );
                    if (matchedAdmin) {
                        const desaName = String(
                            matchedAdmin.DESA ??
                                matchedAdmin.WADMKD ??
                                matchedAdmin.NAMOBJ ??
                                '',
                        ).trim();
                        if (desaName) {
                            props.DESA = desaName;
                        }
                        const kecName = String(
                            matchedAdmin.KECAMATAN ?? matchedAdmin.WADMKC ?? '',
                        ).trim();
                        if (kecName && !props.KECAMATAN) {
                            props.KECAMATAN = kecName.toUpperCase();
                        }
                    }
                }
            }

            landFeat.properties = props;
        }

        return {
            type: 'FeatureCollection',
            features: landFeatures,
        };
    }

    return {
        type: 'FeatureCollection',
        features: allFeatures,
    };
}

function extractPlacemarkProperties(placemark: Element): GeoJsonPropertyMap {
    const props: GeoJsonPropertyMap = {};

    // Direct <name> child
    for (const child of Array.from(placemark.children)) {
        if (child.localName === 'name') {
            const val = child.textContent?.trim();
            if (val) {
                props.NAMA = val;
            }
        }
    }

    // Parent <Folder><name>
    let parent = placemark.parentElement;
    while (parent) {
        if (parent.localName === 'Folder') {
            const folderNameEl = Array.from(parent.children).find(
                (c) => c.localName === 'name',
            );
            const folderName = folderNameEl?.textContent?.trim();
            if (folderName) {
                props.FOLDER = folderName;
            }
            break;
        }
        parent = parent.parentElement;
    }

    // <SimpleData name="...">
    const simpleDataList = Array.from(
        placemark.getElementsByTagName('SimpleData'),
    );
    for (const sd of simpleDataList) {
        const key = sd.getAttribute('name')?.trim();
        const rawVal = sd.textContent?.trim() ?? '';
        if (key && rawVal !== '') {
            const num = Number(rawVal);
            props[key] = !Number.isNaN(num) && rawVal !== '' ? num : rawVal;
        }
    }

    // <Data name="..."><value>
    const dataList = Array.from(placemark.getElementsByTagName('Data'));
    for (const dt of dataList) {
        const key = dt.getAttribute('name')?.trim();
        const valEl = dt.getElementsByTagName('value')[0];
        const rawVal = (valEl?.textContent ?? dt.textContent ?? '').trim();
        if (key && rawVal !== '') {
            const num = Number(rawVal);
            props[key] = !Number.isNaN(num) && rawVal !== '' ? num : rawVal;
        }
    }

    // <description> HTML table
    const descEl = Array.from(placemark.children).find(
        (c) => c.localName === 'description',
    );
    const descRaw = descEl?.textContent?.trim() ?? '';
    if (descRaw) {
        if (descRaw.toLowerCase().includes('<td')) {
            const rowRegex =
                /<tr[^>]*>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<\/tr>/gi;
            let match: RegExpExecArray | null;
            while ((match = rowRegex.exec(descRaw)) !== null) {
                const k = stripHtmlTags(match[1]);
                const v = stripHtmlTags(match[2]);
                if (
                    k &&
                    v &&
                    v.toLowerCase() !== '<null>' &&
                    v.toLowerCase() !== 'null' &&
                    props[k] === undefined
                ) {
                    const normalizedNum = Number(v.replace(',', '.'));
                    props[k] = !Number.isNaN(normalizedNum) ? normalizedNum : v;
                }
            }
        } else {
            const plain = stripHtmlTags(descRaw);
            if (plain) {
                props.KETERANGAN = plain;
            }
        }
    }

    // Normalize common Indonesian GIS field names
    for (const [k, v] of Object.entries(props)) {
        const upperKey = k.toUpperCase();
        if (
            [
                'WADMKD',
                'NAMOBJ_DESA',
                'KELURAHAN',
                'NAMA_DESA',
                'NM_DESA',
            ].includes(upperKey) &&
            !props.DESA &&
            v
        ) {
            props.DESA = String(v);
        }
        if (
            ['WADMKC', 'NAMOBJ_KEC', 'NAMA_KEC', 'NM_KEC', 'KEC'].includes(
                upperKey,
            ) &&
            !props.KECAMATAN &&
            v
        ) {
            props.KECAMATAN = String(v).trim().toUpperCase();
        }
    }

    return props;
}

function stripHtmlTags(html: string): string {
    return html
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .trim();
}

function extractPlacemarkPolygons(placemark: Element): Position[][][] {
    const polygons: Position[][][] = [];
    const polygonElements = Array.from(
        placemark.getElementsByTagName('Polygon'),
    );

    if (polygonElements.length > 0) {
        for (const polyEl of polygonElements) {
            const rings: Position[][] = [];

            const outerEl = polyEl.getElementsByTagName('outerBoundaryIs')[0];
            const outerCoordEl = outerEl
                ? outerEl.getElementsByTagName('coordinates')[0]
                : polyEl.getElementsByTagName('coordinates')[0];

            if (outerCoordEl?.textContent) {
                const outerRing = parseKmlCoordinates(outerCoordEl.textContent);
                if (outerRing.length >= 4) {
                    rings.push(outerRing);
                }
            }

            if (rings.length === 0) {
                continue;
            }

            const innerEls = Array.from(
                polyEl.getElementsByTagName('innerBoundaryIs'),
            );
            for (const innerEl of innerEls) {
                const innerCoordEl =
                    innerEl.getElementsByTagName('coordinates')[0];
                if (innerCoordEl?.textContent) {
                    const holeRing = parseKmlCoordinates(
                        innerCoordEl.textContent,
                    );
                    if (holeRing.length >= 4) {
                        rings.push(holeRing);
                    }
                }
            }

            polygons.push(rings);
        }
    } else {
        const linearRings = Array.from(
            placemark.getElementsByTagName('LinearRing'),
        );
        for (const lr of linearRings) {
            const coordEl = lr.getElementsByTagName('coordinates')[0];
            if (coordEl?.textContent) {
                const ring = parseKmlCoordinates(coordEl.textContent);
                if (ring.length >= 4) {
                    polygons.push([ring]);
                }
            }
        }
    }

    return polygons;
}

function parseKmlCoordinates(coordText: string): Position[] {
    const normalized = coordText.trim().replace(/\s*,\s*/g, ',');
    if (!normalized) {
        return [];
    }

    const tuples = normalized.split(/\s+/);
    if (tuples.length < 3) {
        return [];
    }

    const ring: Position[] = [];
    for (const tuple of tuples) {
        const parts = tuple.split(',');
        if (parts.length < 2) {
            continue;
        }

        const lng = Number(Number(parts[0]).toFixed(6));
        const lat = Number(Number(parts[1]).toFixed(6));

        if (
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
        ) {
            continue;
        }

        ring.push([lng, lat]);
    }

    if (ring.length < 3) {
        return [];
    }

    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
    }

    return ring.length >= 4 ? ring : [];
}

function parseRawJsonToFeatureCollection(
    rawJson: string,
): GeoJsonFeatureCollection {
    let decoded: unknown;
    try {
        decoded = JSON.parse(rawJson);
    } catch {
        throw new Error('File bukan format JSON / GeoJSON yang valid.');
    }

    if (!decoded || typeof decoded !== 'object' || !('type' in decoded)) {
        throw new Error('Struktur GeoJSON tidak valid.');
    }

    const obj = decoded as Record<string, unknown>;
    if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
        return {
            type: 'FeatureCollection',
            features: obj.features as GeoJsonFeature[],
        };
    }

    if (obj.type === 'Feature') {
        return {
            type: 'FeatureCollection',
            features: [obj as unknown as GeoJsonFeature],
        };
    }

    if (obj.type === 'Polygon' || obj.type === 'MultiPolygon') {
        return {
            type: 'FeatureCollection',
            features: [
                {
                    type: 'Feature',
                    properties: {},
                    geometry: obj as unknown as GeoJsonGeometry,
                },
            ],
        };
    }

    throw new Error(`Tipe GeoJSON '${String(obj.type)}' tidak didukung.`);
}

function normalizeAndAnalyzeFeatures(
    features: GeoJsonFeature[],
    fallbackKecamatan?: string,
): {
    features: GeoJsonFeature[];
    totalAreaHa: number;
    bbox: [number, number, number, number] | null;
    detectedKecamatan: string | null;
} {
    const normalizedFeatures: GeoJsonFeature[] = [];
    let totalAreaHa = 0;
    let detectedKecamatan: string | null = null;
    const normalizedFallbackKec = fallbackKecamatan
        ? fallbackKecamatan.trim().toUpperCase()
        : null;

    for (const feature of features) {
        if (!feature?.geometry) {
            continue;
        }

        const geom = feature.geometry;
        if (
            (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon') ||
            !Array.isArray(geom.coordinates)
        ) {
            continue;
        }

        const props: GeoJsonPropertyMap = { ...feature.properties };

        // Detect Kecamatan from feature properties (KECAMATAN, WADMKC, FOLDER)
        const featKec = String(
            props.KECAMATAN ?? props.WADMKC ?? props.FOLDER ?? '',
        )
            .trim()
            .toUpperCase();

        if (featKec && !detectedKecamatan) {
            detectedKecamatan = featKec;
        }

        const effectiveKec = featKec || normalizedFallbackKec;
        if (effectiveKec) {
            props.KECAMATAN = props.KECAMATAN ?? effectiveKec;
            props.nmkec = props.nmkec ?? effectiveKec;
        }

        const existingArea = extractPositiveAreaHa(props);
        if (existingArea !== null) {
            totalAreaHa += existingArea;
        } else {
            const estimatedHa = Number(estimateGeometryAreaHa(geom).toFixed(2));
            props.Luas_Ha = estimatedHa;
            totalAreaHa += estimatedHa;
        }

        normalizedFeatures.push({
            type: 'Feature',
            properties: props,
            geometry: geom,
        });
    }

    if (normalizedFeatures.length === 0) {
        throw new Error(
            'File spasial harus memiliki minimal 1 poligon (Polygon / MultiPolygon).',
        );
    }

    const bbox = getFeaturesBoundingBox(normalizedFeatures);

    return {
        features: normalizedFeatures,
        totalAreaHa: Number(totalAreaHa.toFixed(2)),
        bbox,
        detectedKecamatan,
    };
}

function extractPositiveAreaHa(props: GeoJsonPropertyMap): number | null {
    const keys = [
        'Luas_Ha',
        'LUAS_HA',
        'luas_ha',
        'area_ha',
        'AREA_HA',
        'Luas',
        'LUAS',
        'luas',
    ];
    for (const key of keys) {
        const val = props[key];
        if (val !== undefined && val !== null && val !== '') {
            const num = Number(val);
            if (Number.isFinite(num) && num > 0) {
                return num;
            }
        }
    }
    return null;
}

function estimateGeometryAreaHa(geom: GeoJsonGeometry): number {
    if (geom.type === 'Polygon') {
        return estimatePolygonRingsAreaHa(geom.coordinates);
    }
    if (geom.type === 'MultiPolygon') {
        let total = 0;
        for (const rings of geom.coordinates) {
            total += estimatePolygonRingsAreaHa(rings);
        }
        return total;
    }
    return 0;
}

function estimatePolygonRingsAreaHa(rings: Position[][]): number {
    if (!rings.length || !rings[0]) {
        return 0;
    }
    const outer = estimateRingAreaHa(rings[0]);
    let holes = 0;
    for (let i = 1; i < rings.length; i++) {
        holes += estimateRingAreaHa(rings[i]);
    }
    return Math.max(0, outer - holes);
}

function estimateRingAreaHa(ring: Position[]): number {
    if (ring.length < 3) {
        return 0;
    }
    let area = 0;
    const metersPerDegreeLat = 111320.0;

    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const lng1 = Number(ring[j][0]);
        const lat1 = Number(ring[j][1]);
        const lng2 = Number(ring[i][0]);
        const lat2 = Number(ring[i][1]);

        const avgLatRad = ((lat1 + lat2) / 2.0) * (Math.PI / 180.0);
        const x1 = lng1 * metersPerDegreeLat * Math.cos(avgLatRad);
        const y1 = lat1 * metersPerDegreeLat;
        const x2 = lng2 * metersPerDegreeLat * Math.cos(avgLatRad);
        const y2 = lat2 * metersPerDegreeLat;

        area += x1 * y2 - x2 * y1;
    }

    return Math.abs(area) / 2.0 / 10000.0;
}

function getGeometrySamplePoint(
    geom: GeoJsonGeometry,
): { lat: number; lng: number } | null {
    const outerRing =
        geom.type === 'Polygon'
            ? geom.coordinates[0]
            : geom.coordinates[0]?.[0];

    if (!outerRing || outerRing.length === 0) {
        return null;
    }

    let sumLng = 0;
    let sumLat = 0;
    let count = 0;

    for (const pt of outerRing) {
        if (Array.isArray(pt) && pt.length >= 2) {
            sumLng += Number(pt[0]);
            sumLat += Number(pt[1]);
            count++;
        }
    }

    if (count === 0) {
        return null;
    }

    return {
        lng: sumLng / count,
        lat: sumLat / count,
    };
}

/**
 * Compress and split a GeoJSON FeatureCollection into URL-safe Base64 chunks
 * so it can be uploaded via GET/POST requests without triggering PHP's POST temp file buffering.
 */
export async function encodeGeoJsonIntoChunks(
    geojson: GeoJsonFeatureCollection,
    maxChunkChars = 3500,
): Promise<{
    encoding: 'deflate-b64' | 'raw-b64';
    chunks: string[];
}> {
    const rawJson = JSON.stringify(geojson);
    const utf8Bytes = new TextEncoder().encode(rawJson);

    let payloadBytes: Uint8Array = utf8Bytes;
    let encoding: 'deflate-b64' | 'raw-b64' = 'raw-b64';

    if (typeof CompressionStream !== 'undefined') {
        try {
            const compressedStream = new Blob([utf8Bytes.buffer as ArrayBuffer])
                .stream()
                .pipeThrough(new CompressionStream('deflate-raw'));
            const buffer = await new Response(compressedStream).arrayBuffer();
            if (buffer.byteLength > 0) {
                payloadBytes = new Uint8Array(buffer);
                encoding = 'deflate-b64';
            }
        } catch {
            payloadBytes = utf8Bytes;
            encoding = 'raw-b64';
        }
    }

    let binaryStr = '';
    const blockSize = 8192;
    for (let i = 0; i < payloadBytes.length; i += blockSize) {
        const slice = payloadBytes.subarray(i, i + blockSize);
        binaryStr += String.fromCharCode(...slice);
    }

    const base64UrlSafe = btoa(binaryStr)
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

    const chunks: string[] = [];
    for (let i = 0; i < base64UrlSafe.length; i += maxChunkChars) {
        chunks.push(base64UrlSafe.slice(i, i + maxChunkChars));
    }

    return {
        encoding,
        chunks,
    };
}

/**
 * Read any File (.kmz, .kml, .geojson) as raw bytes and split into URL-safe Base64 chunks
 * so the exact original file format and bytes are preserved without conversion on the server.
 */
export async function encodeFileIntoChunks(
    file: File,
    maxChunkChars = 3500,
): Promise<{
    encoding: 'deflate-b64' | 'raw-b64';
    chunks: string[];
}> {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    let binaryStr = '';
    const blockSize = 8192;
    for (let i = 0; i < bytes.length; i += blockSize) {
        const slice = bytes.subarray(i, i + blockSize);
        binaryStr += String.fromCharCode(...slice);
    }

    const base64UrlSafe = btoa(binaryStr)
        .replace(/\+/g, '-')
        .replace(/\//g, '_');

    const chunks: string[] = [];
    for (let i = 0; i < base64UrlSafe.length; i += maxChunkChars) {
        chunks.push(base64UrlSafe.slice(i, i + maxChunkChars));
    }

    return {
        encoding: 'raw-b64',
        chunks,
    };
}
