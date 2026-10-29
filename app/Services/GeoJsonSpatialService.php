<?php

namespace App\Services;

use App\Models\SpatialMap;
use DOMDocument;
use DOMElement;
use DOMXPath;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;
use ZipArchive;

class GeoJsonSpatialService
{
    /**
     * All 31 Kecamatan in Kabupaten Indramayu.
     *
     * @var array<int, string>
     */
    public const INDRAMAYU_KECAMATAN = [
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

    /**
     * Return sorted list of Kecamatan names in Kabupaten Indramayu.
     *
     * @return array<int, string>
     */
    public function getIndramayuKecamatanList(): array
    {
        $kecGeo = $this->loadBaseMapGeoJson('indramayu_kecamatan.json');
        $features = is_array($kecGeo['features'] ?? null) ? $kecGeo['features'] : [];

        $names = [];
        foreach ($features as $feature) {
            $name = strtoupper(trim((string) ($feature['properties']['nmkec'] ?? '')));
            if ($name !== '') {
                $names[$name] = $name;
            }
        }

        if (count($names) === 0) {
            return self::INDRAMAYU_KECAMATAN;
        }

        ksort($names);

        return array_values($names);
    }

    /**
     * Parse, convert (if KMZ/KML), and analyze an uploaded spatial file (.kmz, .kml, .geojson, .json).
     *
     * @return array{
     *     geojson: array<string, mixed>,
     *     feature_count: int,
     *     total_area_ha: float,
     *     bbox: array{0: float, 1: float, 2: float, 3: float}|null,
     *     source_format: 'KMZ'|'KML'|'GEOJSON'
     * }
     */
    public function parseAndAnalyzeUploadedFile(UploadedFile $file, ?string $kecamatan = null): array
    {
        $rawContent = $file->get();
        $rawString = is_string($rawContent) ? $rawContent : '';

        return $this->parseAndAnalyzeRawContent($rawString, $file->getClientOriginalName(), $kecamatan, $file->getRealPath() ?: null);
    }

    /**
     * Parse and analyze raw file content (binary KMZ, XML KML, or GeoJSON string).
     *
     * @return array{
     *     geojson: array<string, mixed>,
     *     feature_count: int,
     *     total_area_ha: float,
     *     bbox: array{0: float, 1: float, 2: float, 3: float}|null,
     *     source_format: 'KMZ'|'KML'|'GEOJSON'
     * }
     */
    public function parseAndAnalyzeRawContent(string $rawContent, string $filename, ?string $kecamatan = null, ?string $realPath = null): array
    {
        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

        if (trim($rawContent) === '') {
            throw new InvalidArgumentException('Isi file spasial kosong atau tidak dapat dibaca.');
        }

        $trimmed = ltrim($rawContent, "\xEF\xBB\xBF \t\n\r\0\x0B");
        $isJsonContent = str_starts_with($trimmed, '{') || str_starts_with($trimmed, '[');

        // 1. If content is clearly JSON / GeoJSON, parse directly regardless of extension
        if ($isJsonContent && ($extension === 'geojson' || $extension === 'json' || strncmp($rawContent, "PK\x03\x04", 4) !== 0)) {
            $analysis = $this->parseAndAnalyzeGeoJson($rawContent, $kecamatan);
            $analysis['source_format'] = 'GEOJSON';

            return $analysis;
        }

        // 2. Check if file is KMZ (by .kmz extension or ZIP magic bytes PK\x03\x04)
        $isZipMagic = strncmp($rawContent, "PK\x03\x04", 4) === 0;
        if ($extension === 'kmz' || $isZipMagic) {
            $kmlStrings = $this->extractKmlStringsFromKmz($realPath ?? '', $rawContent);
            $mergedFeatures = [];

            foreach ($kmlStrings as $kmlXml) {
                $converted = $this->convertKmlToGeoJson($kmlXml, $kecamatan);
                if (isset($converted['features']) && is_array($converted['features'])) {
                    foreach ($converted['features'] as $feature) {
                        $mergedFeatures[] = $feature;
                    }
                }
            }

            if (count($mergedFeatures) === 0) {
                throw new InvalidArgumentException('File KMZ tidak mengandung poligon (Polygon / MultiGeometry) yang valid.');
            }

            $geoJsonString = (string) json_encode([
                'type' => 'FeatureCollection',
                'features' => $mergedFeatures,
            ], JSON_UNESCAPED_SLASHES);

            $analysis = $this->parseAndAnalyzeGeoJson($geoJsonString, $kecamatan);
            $analysis['source_format'] = 'KMZ';

            return $analysis;
        }

        // 3. Check if file is KML (by .kml extension or XML/KML tags)
        $isXmlContent = str_starts_with($trimmed, '<?xml') || str_starts_with($trimmed, '<kml') || str_contains(substr($trimmed, 0, 512), '<kml');

        if ($extension === 'kml' || $isXmlContent) {
            $converted = $this->convertKmlToGeoJson($rawContent, $kecamatan);
            $geoJsonString = (string) json_encode($converted, JSON_UNESCAPED_SLASHES);

            $analysis = $this->parseAndAnalyzeGeoJson($geoJsonString, $kecamatan);
            $analysis['source_format'] = 'KML';

            return $analysis;
        }

        // 4. Default: Parse as GeoJSON / JSON
        $analysis = $this->parseAndAnalyzeGeoJson($rawContent, $kecamatan);
        $analysis['source_format'] = 'GEOJSON';

        return $analysis;
    }

    /**
     * Extract all KML XML strings from a KMZ archive.
     *
     * @return array<int, string>
     */
    public function extractKmlStringsFromKmz(string $filePath, ?string $rawBinary = null): array
    {
        if (! class_exists(ZipArchive::class)) {
            throw new InvalidArgumentException('Ekstensi PHP ZipArchive tidak tersedia untuk mengekstrak file KMZ.');
        }

        $tempFile = null;
        $targetPath = $filePath;

        try {
            if ($targetPath === '' || ! is_file($targetPath)) {
                if ($rawBinary === null || $rawBinary === '') {
                    throw new InvalidArgumentException('File KMZ tidak dapat dibaca.');
                }

                $tempDir = storage_path('app/private');
                if (! File::isDirectory($tempDir)) {
                    File::makeDirectory($tempDir, 0755, true);
                }

                $tempFile = $tempDir.DIRECTORY_SEPARATOR.'kmz_'.Str::random(12).'.kmz';
                File::put($tempFile, $rawBinary);
                $targetPath = $tempFile;
            }

            $zip = new ZipArchive;
            $openResult = $zip->open($targetPath);

            if ($openResult !== true) {
                throw new InvalidArgumentException('File KMZ rusak atau bukan arsip ZIP/KMZ yang valid.');
            }

            $kmlEntries = [];
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $stat = $zip->statIndex($i);
                if (! is_array($stat) || ! isset($stat['name'])) {
                    continue;
                }

                $entryName = (string) $stat['name'];
                if (str_ends_with(strtolower($entryName), '.kml')) {
                    $content = $zip->getFromIndex($i);
                    if (is_string($content) && trim($content) !== '') {
                        if (strtolower(basename($entryName)) === 'doc.kml') {
                            array_unshift($kmlEntries, $content);
                        } else {
                            $kmlEntries[] = $content;
                        }
                    }
                }
            }

            $zip->close();

            if (count($kmlEntries) === 0) {
                throw new InvalidArgumentException('File KMZ tidak memiliki dokumen KML (.kml) di dalamnya.');
            }

            return $kmlEntries;
        } finally {
            if ($tempFile !== null && is_file($tempFile)) {
                @unlink($tempFile);
            }
        }
    }

    /**
     * Convert a KML XML string into a GeoJSON FeatureCollection array.
     *
     * @return array{type: string, features: array<int, array<string, mixed>>}
     */
    public function convertKmlToGeoJson(string $kmlXml): array
    {
        $cleanedXml = ltrim($kmlXml, "\xEF\xBB\xBF \t\n\r\0\x0B");
        if ($cleanedXml === '') {
            throw new InvalidArgumentException('Dokumen KML kosong.');
        }

        $previousLibXmlState = libxml_use_internal_errors(true);

        $dom = new DOMDocument('1.0', 'UTF-8');
        $loaded = $dom->loadXML($cleanedXml, LIBXML_NOERROR | LIBXML_NOWARNING | LIBXML_NONET | LIBXML_PARSEHUGE);

        libxml_clear_errors();
        libxml_use_internal_errors($previousLibXmlState);

        if (! $loaded) {
            throw new InvalidArgumentException('Format XML pada file KML/KMZ tidak valid.');
        }

        $xpath = new DOMXPath($dom);
        $placemarks = $xpath->query('//*[local-name()="Placemark"]');

        $features = [];

        if ($placemarks !== false) {
            foreach ($placemarks as $placemark) {
                if (! $placemark instanceof DOMElement) {
                    continue;
                }

                $properties = $this->extractPlacemarkProperties($xpath, $placemark);
                $polygons = $this->extractPlacemarkPolygons($xpath, $placemark);

                if (count($polygons) === 0) {
                    continue;
                }

                if (count($polygons) === 1) {
                    $geometry = [
                        'type' => 'Polygon',
                        'coordinates' => $polygons[0],
                    ];
                } else {
                    $geometry = [
                        'type' => 'MultiPolygon',
                        'coordinates' => $polygons,
                    ];
                }

                $features[] = [
                    'type' => 'Feature',
                    'properties' => $properties,
                    'geometry' => $geometry,
                ];
            }
        }

        if (count($features) === 0) {
            throw new InvalidArgumentException('Tidak ditemukan poligon lahan (Polygon / MultiGeometry) di dalam file KML/KMZ.');
        }

        // Separate administrative reference boundaries (REMARK="Wilayah Administrasi...") from actual land polygons if both exist
        $adminFeatures = [];
        $landFeatures = [];

        foreach ($features as $feature) {
            $remark = (string) ($feature['properties']['REMARK'] ?? '');
            if (stripos($remark, 'Wilayah Administrasi') !== false) {
                $adminFeatures[] = $feature;
            } else {
                $landFeatures[] = $feature;
            }
        }

        if (count($adminFeatures) > 0 && count($landFeatures) > 0) {
            $adminCollection = [
                'type' => 'FeatureCollection',
                'features' => $adminFeatures,
            ];

            $adminKecamatan = null;
            foreach ($adminFeatures as $adminFeat) {
                $kec = strtoupper(trim((string) ($adminFeat['properties']['KECAMATAN'] ?? $adminFeat['properties']['WADMKC'] ?? '')));
                if ($kec !== '') {
                    $adminKecamatan = $kec;
                    break;
                }
            }

            foreach ($landFeatures as &$landFeat) {
                $props = is_array($landFeat['properties'] ?? null) ? $landFeat['properties'] : [];
                if ($adminKecamatan !== null && ! isset($props['KECAMATAN'])) {
                    $props['KECAMATAN'] = $adminKecamatan;
                }

                if (! isset($props['DESA']) && isset($landFeat['geometry']) && is_array($landFeat['geometry'])) {
                    $samplePoint = $this->getGeometrySampleCentroid($landFeat['geometry']);
                    if ($samplePoint !== null) {
                        $matchedAdmin = $this->findMatchingFeature($samplePoint['lat'], $samplePoint['lng'], $adminCollection);
                        if ($matchedAdmin !== null) {
                            $desaName = trim((string) ($matchedAdmin['DESA'] ?? $matchedAdmin['WADMKD'] ?? $matchedAdmin['NAMOBJ'] ?? ''));
                            if ($desaName !== '') {
                                $props['DESA'] = $desaName;
                            }
                            $kecName = strtoupper(trim((string) ($matchedAdmin['KECAMATAN'] ?? $matchedAdmin['WADMKC'] ?? '')));
                            if ($kecName !== '' && ! isset($props['KECAMATAN'])) {
                                $props['KECAMATAN'] = $kecName;
                            }
                        }
                    }
                }

                $landFeat['properties'] = $props;
            }
            unset($landFeat);

            return [
                'type' => 'FeatureCollection',
                'features' => $landFeatures,
            ];
        }

        return [
            'type' => 'FeatureCollection',
            'features' => $features,
        ];
    }

    /**
     * Compute a sample centroid point {lat, lng} from the outer ring of a Polygon or MultiPolygon.
     *
     * @param  array<string, mixed>  $geometry
     * @return array{lat: float, lng: float}|null
     */
    private function getGeometrySampleCentroid(array $geometry): ?array
    {
        $type = $geometry['type'] ?? '';
        $coords = $geometry['coordinates'] ?? null;

        if (! is_array($coords)) {
            return null;
        }

        $outerRing = null;
        if ($type === 'Polygon' && isset($coords[0]) && is_array($coords[0])) {
            $outerRing = $coords[0];
        } elseif ($type === 'MultiPolygon' && isset($coords[0][0]) && is_array($coords[0][0])) {
            $outerRing = $coords[0][0];
        }

        if (! is_array($outerRing) || count($outerRing) === 0) {
            return null;
        }

        $sumLng = 0.0;
        $sumLat = 0.0;
        $count = 0;

        foreach ($outerRing as $pt) {
            if (is_array($pt) && count($pt) >= 2 && is_numeric($pt[0]) && is_numeric($pt[1])) {
                $sumLng += (float) $pt[0];
                $sumLat += (float) $pt[1];
                $count++;
            }
        }

        if ($count === 0) {
            return null;
        }

        return [
            'lat' => $sumLat / $count,
            'lng' => $sumLng / $count,
        ];
    }

    /**
     * Extract metadata properties from a KML <Placemark> element (including ExtendedData, SchemaData, and HTML description tables).
     *
     * @return array<string, mixed>
     */
    private function extractPlacemarkProperties(DOMXPath $xpath, DOMElement $placemark): array
    {
        $props = [];

        $nameNodes = $xpath->query('./*[local-name()="name"]', $placemark);
        if ($nameNodes !== false && $nameNodes->length > 0) {
            $nameVal = trim((string) $nameNodes->item(0)?->textContent);
            if ($nameVal !== '') {
                $props['NAMA'] = $nameVal;
            }
        }

        $folderNodes = $xpath->query('ancestor::*[local-name()="Folder"][1]/*[local-name()="name"]', $placemark);
        if ($folderNodes !== false && $folderNodes->length > 0) {
            $folderVal = trim((string) $folderNodes->item(0)?->textContent);
            if ($folderVal !== '') {
                $props['FOLDER'] = $folderVal;
            }
        }

        // Extract <ExtendedData><SchemaData><SimpleData name="...">
        $simpleDataNodes = $xpath->query('.//*[local-name()="SimpleData"]', $placemark);
        if ($simpleDataNodes !== false) {
            foreach ($simpleDataNodes as $node) {
                if ($node instanceof DOMElement) {
                    $key = trim($node->getAttribute('name'));
                    $val = trim($node->textContent);
                    if ($key !== '' && $val !== '') {
                        $props[$key] = is_numeric($val) ? (str_contains($val, '.') ? (float) $val : (int) $val) : $val;
                    }
                }
            }
        }

        // Extract <ExtendedData><Data name="..."><value>
        $dataNodes = $xpath->query('.//*[local-name()="Data"]', $placemark);
        if ($dataNodes !== false) {
            foreach ($dataNodes as $node) {
                if ($node instanceof DOMElement) {
                    $key = trim($node->getAttribute('name'));
                    $valueNodes = $xpath->query('./*[local-name()="value"]', $node);
                    $val = $valueNodes !== false && $valueNodes->length > 0
                        ? trim((string) $valueNodes->item(0)?->textContent)
                        : trim($node->textContent);
                    if ($key !== '' && $val !== '') {
                        $props[$key] = is_numeric($val) ? (str_contains($val, '.') ? (float) $val : (int) $val) : $val;
                    }
                }
            }
        }

        // Extract attributes from <description> (often an HTML table exported by ArcGIS / QGIS)
        $descNodes = $xpath->query('./*[local-name()="description"]', $placemark);
        if ($descNodes !== false && $descNodes->length > 0) {
            $descRaw = trim((string) $descNodes->item(0)?->textContent);
            if ($descRaw !== '') {
                if (stripos($descRaw, '<td') !== false) {
                    $tableProps = $this->parseDescriptionHtmlTable($descRaw);
                    foreach ($tableProps as $k => $v) {
                        if (! isset($props[$k])) {
                            $props[$k] = $v;
                        }
                    }
                } else {
                    $plainDesc = trim(strip_tags($descRaw));
                    if ($plainDesc !== '') {
                        $props['KETERANGAN'] = $plainDesc;
                    }
                }
            }
        }

        // Normalize common Indonesian GIS shapefile/KML field names (WADMKD, WADMKC, NAMOBJ, etc.)
        foreach ($props as $key => $val) {
            $upperKey = strtoupper((string) $key);
            if (in_array($upperKey, ['WADMKD', 'NAMOBJ_DESA', 'KELURAHAN', 'NAMA_DESA', 'NM_DESA'], true) && ! isset($props['DESA'])) {
                $props['DESA'] = (string) $val;
            }
            if (in_array($upperKey, ['WADMKC', 'NAMOBJ_KEC', 'NAMA_KEC', 'NM_KEC', 'KEC'], true) && ! isset($props['KECAMATAN'])) {
                $props['KECAMATAN'] = strtoupper(trim((string) $val));
            }
        }

        return $props;
    }

    /**
     * Parse key-value pairs from an HTML table inside a KML <description> balloon (ArcGIS / QGIS KML export format).
     *
     * @return array<string, int|float|string>
     */
    private function parseDescriptionHtmlTable(string $html): array
    {
        $result = [];

        if (preg_match_all('/<tr[^>]*>\s*<t[dh][^>]*>(.*?)<\/t[dh]>\s*<t[dh][^>]*>(.*?)<\/t[dh]>\s*<\/tr>/is', $html, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $match) {
                $key = trim(html_entity_decode(strip_tags($match[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                $val = trim(html_entity_decode(strip_tags($match[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));

                if ($key === '' || $val === '' || strtolower($val) === '&lt;null&gt;' || strtolower($val) === 'null') {
                    continue;
                }

                // Handle Indonesian comma decimal numbers if numeric
                $normalizedNumeric = str_replace(',', '.', $val);
                if (is_numeric($normalizedNumeric)) {
                    $result[$key] = str_contains($normalizedNumeric, '.') ? (float) $normalizedNumeric : (int) $normalizedNumeric;
                } else {
                    $result[$key] = $val;
                }
            }
        }

        return $result;
    }

    /**
     * Extract all Polygon coordinate rings from a KML <Placemark>.
     *
     * @return array<int, array<int, array<int, array{0: float, 1: float}>>>
     */
    private function extractPlacemarkPolygons(DOMXPath $xpath, DOMElement $placemark): array
    {
        $polygons = [];

        $polygonNodes = $xpath->query('.//*[local-name()="Polygon"]', $placemark);
        if ($polygonNodes !== false && $polygonNodes->length > 0) {
            foreach ($polygonNodes as $polygonNode) {
                if (! $polygonNode instanceof DOMElement) {
                    continue;
                }

                $rings = [];

                // Outer boundary ring
                $outerCoordsNodes = $xpath->query('.//*[local-name()="outerBoundaryIs"]//*[local-name()="coordinates"]', $polygonNode);
                if ($outerCoordsNodes !== false && $outerCoordsNodes->length > 0) {
                    $outerRing = $this->parseKmlCoordinateString((string) $outerCoordsNodes->item(0)?->textContent);
                    if (count($outerRing) >= 4) {
                        $rings[] = $outerRing;
                    }
                } else {
                    // Fallback: direct LinearRing inside Polygon
                    $linearRingCoords = $xpath->query('.//*[local-name()="LinearRing"]//*[local-name()="coordinates"]', $polygonNode);
                    if ($linearRingCoords !== false && $linearRingCoords->length > 0) {
                        $outerRing = $this->parseKmlCoordinateString((string) $linearRingCoords->item(0)?->textContent);
                        if (count($outerRing) >= 4) {
                            $rings[] = $outerRing;
                        }
                    }
                }

                if (count($rings) === 0) {
                    continue;
                }

                // Inner boundary rings (holes)
                $innerCoordsNodes = $xpath->query('.//*[local-name()="innerBoundaryIs"]//*[local-name()="coordinates"]', $polygonNode);
                if ($innerCoordsNodes !== false) {
                    foreach ($innerCoordsNodes as $innerCoordNode) {
                        $holeRing = $this->parseKmlCoordinateString((string) $innerCoordNode->textContent);
                        if (count($holeRing) >= 4) {
                            $rings[] = $holeRing;
                        }
                    }
                }

                $polygons[] = $rings;
            }
        }

        // Fallback if Placemark uses MultiGeometry/LinearRing directly without Polygon wrapper
        if (count($polygons) === 0) {
            $ringCoordNodes = $xpath->query('.//*[local-name()="LinearRing"]//*[local-name()="coordinates"]', $placemark);
            if ($ringCoordNodes !== false) {
                foreach ($ringCoordNodes as $coordNode) {
                    $ring = $this->parseKmlCoordinateString((string) $coordNode->textContent);
                    if (count($ring) >= 4) {
                        $polygons[] = [$ring];
                    }
                }
            }
        }

        return $polygons;
    }

    /**
     * Parse a KML <coordinates> string ("lon,lat[,alt] lon,lat[,alt] ...") into a closed GeoJSON LinearRing.
     *
     * @return array<int, array{0: float, 1: float}>
     */
    private function parseKmlCoordinateString(string $coordText): array
    {
        $normalized = preg_replace('/\s*,\s*/', ',', trim($coordText));
        if (! is_string($normalized) || $normalized === '') {
            return [];
        }

        $tuples = preg_split('/\s+/', $normalized, -1, PREG_SPLIT_NO_EMPTY);
        if (! is_array($tuples) || count($tuples) < 3) {
            return [];
        }

        $ring = [];
        foreach ($tuples as $tuple) {
            $parts = explode(',', $tuple);
            if (count($parts) < 2 || ! is_numeric($parts[0]) || ! is_numeric($parts[1])) {
                continue;
            }

            $lng = round((float) $parts[0], 7);
            $lat = round((float) $parts[1], 7);

            if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                continue;
            }

            $ring[] = [$lng, $lat];
        }

        if (count($ring) < 3) {
            return [];
        }

        $first = $ring[0];
        $last = $ring[count($ring) - 1];
        if ($first[0] !== $last[0] || $first[1] !== $last[1]) {
            $ring[] = $first;
        }

        return count($ring) >= 4 ? $ring : [];
    }

    /**
     * Parse and validate a GeoJSON string, injecting Kecamatan metadata into each feature if provided.
     *
     * @return array{
     *     geojson: array<string, mixed>,
     *     feature_count: int,
     *     total_area_ha: float,
     *     bbox: array{0: float, 1: float, 2: float, 3: float}|null
     * }
     */
    public function parseAndAnalyzeGeoJson(string $rawJson, ?string $kecamatan = null): array
    {
        /** @var mixed $decoded */
        $decoded = json_decode($rawJson, true);

        if (! is_array($decoded) || ! isset($decoded['type'])) {
            throw new InvalidArgumentException('File bukan format JSON / GeoJSON yang valid.');
        }

        $type = (string) $decoded['type'];
        $features = [];

        if ($type === 'FeatureCollection') {
            if (! isset($decoded['features']) || ! is_array($decoded['features'])) {
                throw new InvalidArgumentException('GeoJSON FeatureCollection tidak memiliki array features yang valid.');
            }
            $features = $decoded['features'];
        } elseif ($type === 'Feature') {
            $features = [$decoded];
        } elseif (in_array($type, ['Polygon', 'MultiPolygon'], true)) {
            $features = [[
                'type' => 'Feature',
                'properties' => [],
                'geometry' => $decoded,
            ]];
        } else {
            throw new InvalidArgumentException("Tipe GeoJSON '{$type}' tidak didukung. Gunakan FeatureCollection, Feature, Polygon, atau MultiPolygon.");
        }

        $normalizedKecamatan = $kecamatan ? strtoupper(trim($kecamatan)) : null;

        $normalizedFeatures = [];
        $featureCount = 0;
        $totalAreaHa = 0.0;
        $minLng = INF;
        $minLat = INF;
        $maxLng = -INF;
        $maxLat = -INF;

        foreach ($features as $feature) {
            if (! is_array($feature) || ! isset($feature['geometry']) || ! is_array($feature['geometry'])) {
                continue;
            }

            $geometry = $feature['geometry'];
            $geomType = $geometry['type'] ?? '';
            $coords = $geometry['coordinates'] ?? null;

            if (! in_array($geomType, ['Polygon', 'MultiPolygon'], true) || ! is_array($coords)) {
                continue;
            }

            $featureCount++;

            $props = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];
            if ($normalizedKecamatan !== null && $normalizedKecamatan !== '') {
                $props['KECAMATAN'] = $props['KECAMATAN'] ?? $normalizedKecamatan;
                $props['nmkec'] = $props['nmkec'] ?? $normalizedKecamatan;
            }

            $propArea = $this->extractAreaHaFromProperties($props);
            if ($propArea !== null) {
                $totalAreaHa += $propArea;
            } else {
                $estimatedHa = round($this->estimateGeometryAreaHa($geomType, $coords), 2);
                $props['Luas_Ha'] = $estimatedHa;
                $totalAreaHa += $estimatedHa;
            }

            $this->expandBoundsFromCoordinates($coords, $minLng, $minLat, $maxLng, $maxLat);

            $normalizedFeatures[] = [
                'type' => 'Feature',
                'properties' => $props,
                'geometry' => $geometry,
            ];
        }

        if ($featureCount === 0) {
            throw new InvalidArgumentException('GeoJSON harus memiliki minimal 1 poligon (Polygon atau MultiPolygon).');
        }

        $bbox = is_finite($minLng) && is_finite($minLat) && is_finite($maxLng) && is_finite($maxLat)
            ? [round($minLng, 6), round($minLat, 6), round($maxLng, 6), round($maxLat, 6)]
            : null;

        return [
            'geojson' => [
                'type' => 'FeatureCollection',
                'features' => $normalizedFeatures,
            ],
            'feature_count' => $featureCount,
            'total_area_ha' => round($totalAreaHa, 2),
            'bbox' => $bbox,
        ];
    }

    /**
     * Load and merge all active per-Kecamatan GeoJSON features for a given type (LP2B / LSD) and year.
     *
     * @return array{type: string, features: array<int, mixed>}
     */
    public function loadCombinedGeoJson(string $type, int $year, ?string $kecamatan = null): array
    {
        ini_set('memory_limit', '512M');

        $this->ensureDefaultMapsExist();

        $normalizedType = strtoupper(trim($type));
        $normalizedKec = $kecamatan && strtoupper(trim($kecamatan)) !== 'ALL'
            ? strtoupper(trim($kecamatan))
            : null;

        $query = SpatialMap::query()
            ->active()
            ->where('type', $normalizedType)
            ->where('year', $year)
            ->orderBy('kecamatan')
            ->orderByDesc('id');

        if ($normalizedKec !== null) {
            $query->where('kecamatan', $normalizedKec);
        }

        $maps = $query->get();

        // Fallback to latest active year if requested year has no maps yet
        if ($maps->isEmpty()) {
            $fallbackYear = SpatialMap::query()
                ->active()
                ->where('type', $normalizedType)
                ->max('year');

            if ($fallbackYear) {
                $fallbackQuery = SpatialMap::query()
                    ->active()
                    ->where('type', $normalizedType)
                    ->where('year', (int) $fallbackYear)
                    ->orderBy('kecamatan')
                    ->orderByDesc('id');

                if ($normalizedKec !== null) {
                    $fallbackQuery->where('kecamatan', $normalizedKec);
                }

                $maps = $fallbackQuery->get();
            }
        }

        $mergedFeatures = [];
        foreach ($maps as $map) {
            $geoJson = $this->loadSpatialMapGeoJson($map);
            $features = is_array($geoJson['features'] ?? null) ? $geoJson['features'] : [];

            foreach ($features as $feature) {
                if (! is_array($feature)) {
                    continue;
                }
                $props = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];
                $props['KECAMATAN'] = $props['KECAMATAN'] ?? $map->kecamatan;
                $props['TAHUN_PETA'] = $props['TAHUN_PETA'] ?? $map->year;
                $props['NAMA_PETA'] = $map->name;
                $feature['properties'] = $props;

                $mergedFeatures[] = $feature;
            }
        }

        return [
            'type' => 'FeatureCollection',
            'features' => $mergedFeatures,
        ];
    }

    /**
     * Get or build a cached combined GeoJSON file on disk for fast, zero-memory streaming.
     */
    public function getOrGenerateCombinedGeoJsonFile(string $type, int $year, ?string $kecamatan = null): ?string
    {
        ini_set('memory_limit', '512M');

        $normalizedType = strtoupper(trim($type));
        $normalizedKec = $kecamatan && strtoupper(trim($kecamatan)) !== 'ALL'
            ? strtoupper(trim($kecamatan))
            : null;

        $slugKec = $normalizedKec ? Str::slug($normalizedKec) : 'all';
        $relativeCachePath = "spatial-maps/cache_combined_{$normalizedType}_{$year}_{$slugKec}.geojson";

        if (Storage::disk('public')->exists($relativeCachePath)) {
            return Storage::disk('public')->path($relativeCachePath);
        }

        $combined = $this->loadCombinedGeoJson($type, $year, $kecamatan);
        $encoded = json_encode($combined, JSON_UNESCAPED_SLASHES);

        Storage::disk('public')->put($relativeCachePath, is_string($encoded) ? $encoded : '{}');

        return Storage::disk('public')->path($relativeCachePath);
    }

    /**
     * Clear cached combined GeoJSON files on disk.
     */
    public function clearCombinedGeoJsonCache(?string $type = null): void
    {
        $prefix = $type ? 'cache_combined_'.strtoupper(trim($type)) : 'cache_combined_';
        $files = Storage::disk('public')->files('spatial-maps');

        foreach ($files as $file) {
            $filename = basename($file);
            if (str_starts_with($filename, $prefix)) {
                Storage::disk('public')->delete($file);
            }
        }
    }

    /**
     * Check whether a coordinate (latitude, longitude) falls inside Indramayu Kecamatan, Desa, LP2B, and LSD layers.
     *
     * @return array{
     *     coordinate: array{latitude: float, longitude: float},
     *     year: int,
     *     in_indramayu: bool,
     *     kecamatan: array<string, mixed>|null,
     *     desa: array<string, mixed>|null,
     *     lp2b: array{inside: bool, map_name: string|null, kecamatan: string|null, year: int|null, properties: array<string, mixed>|null},
     *     lsd: array{inside: bool, map_name: string|null, kecamatan: string|null, year: int|null, properties: array<string, mixed>|null}
     * }
     */
    public function checkCoordinate(float $latitude, float $longitude, ?int $year = null): array
    {
        $this->ensureDefaultMapsExist();

        $kecamatanGeoJson = $this->loadBaseMapGeoJson('indramayu_kecamatan.json');
        $desaGeoJson = $this->loadBaseMapGeoJson('indramayu_desa.json');

        $matchedKecamatan = $kecamatanGeoJson ? $this->findMatchingFeature($latitude, $longitude, $kecamatanGeoJson) : null;
        $matchedDesa = $desaGeoJson ? $this->findMatchingFeature($latitude, $longitude, $desaGeoJson) : null;

        $detectedKecName = strtoupper(trim((string) ($matchedKecamatan['nmkec'] ?? $matchedDesa['KECAMATAN'] ?? '')));

        $targetYear = $year ?? (int) (SpatialMap::query()->active()->max('year') ?: date('Y'));

        $lp2bResult = $this->checkCoordinateAgainstType(
            latitude: $latitude,
            longitude: $longitude,
            type: SpatialMap::TYPE_LP2B,
            year: $targetYear,
            preferredKecamatan: $detectedKecName !== '' ? $detectedKecName : null,
        );

        $lsdResult = $this->checkCoordinateAgainstType(
            latitude: $latitude,
            longitude: $longitude,
            type: SpatialMap::TYPE_LSD,
            year: $targetYear,
            preferredKecamatan: $detectedKecName !== '' ? $detectedKecName : null,
        );

        return [
            'coordinate' => [
                'latitude' => $latitude,
                'longitude' => $longitude,
            ],
            'year' => $targetYear,
            'in_indramayu' => $matchedKecamatan !== null || $matchedDesa !== null,
            'kecamatan' => $matchedKecamatan,
            'desa' => $matchedDesa,
            'lp2b' => $lp2bResult,
            'lsd' => $lsdResult,
        ];
    }

    /**
     * Check a coordinate against all active per-Kecamatan SpatialMaps of a given type and year.
     *
     * @return array{inside: bool, map_name: string|null, kecamatan: string|null, year: int|null, properties: array<string, mixed>|null}
     */
    private function checkCoordinateAgainstType(
        float $latitude,
        float $longitude,
        string $type,
        int $year,
        ?string $preferredKecamatan = null,
    ): array {
        $maps = SpatialMap::query()
            ->active()
            ->where('type', $type)
            ->where('year', $year)
            ->orderByDesc('id')
            ->get();

        if ($maps->isEmpty()) {
            $fallbackYear = SpatialMap::query()
                ->active()
                ->where('type', $type)
                ->max('year');

            if ($fallbackYear) {
                $maps = SpatialMap::query()
                    ->active()
                    ->where('type', $type)
                    ->where('year', (int) $fallbackYear)
                    ->orderByDesc('id')
                    ->get();
            }
        }

        // Prioritize maps matching the detected Kecamatan first for speed
        if ($preferredKecamatan !== null) {
            $maps = $maps->sortByDesc(
                fn (SpatialMap $map) => strtoupper($map->kecamatan) === $preferredKecamatan ? 1 : 0,
            )->values();
        }

        foreach ($maps as $map) {
            $geoJson = $this->loadSpatialMapGeoJson($map);
            if (! $geoJson) {
                continue;
            }

            $matchedProps = $this->findMatchingFeature($latitude, $longitude, $geoJson);
            if ($matchedProps !== null) {
                return [
                    'inside' => true,
                    'map_name' => $map->name,
                    'kecamatan' => $map->kecamatan,
                    'year' => $map->year,
                    'properties' => $matchedProps,
                ];
            }
        }

        $firstMap = $maps->first();

        return [
            'inside' => false,
            'map_name' => $firstMap?->name,
            'kecamatan' => $preferredKecamatan ?? $firstMap?->kecamatan,
            'year' => $firstMap?->year ?? $year,
            'properties' => null,
        ];
    }

    /**
     * Load a base map GeoJSON from the `Peta` directory.
     *
     * @return array<string, mixed>|null
     */
    public function loadBaseMapGeoJson(string $filename): ?array
    {
        $path = base_path('Peta'.DIRECTORY_SEPARATOR.$filename);
        if (! File::exists($path)) {
            return null;
        }

        /** @var mixed $decoded */
        $decoded = json_decode(File::get($path), true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Load the GeoJSON array for a given SpatialMap model (supports KMZ, KML, and GeoJSON files).
     *
     * @return array<string, mixed>|null
     */
    public function loadSpatialMapGeoJson(SpatialMap $spatialMap): ?array
    {
        $content = null;
        $realPath = null;

        if (Storage::disk('public')->exists($spatialMap->file_path)) {
            $content = Storage::disk('public')->get($spatialMap->file_path);
            $realPath = Storage::disk('public')->path($spatialMap->file_path);
        } else {
            $fallbackPath = base_path($spatialMap->file_path);
            if (File::exists($fallbackPath)) {
                $content = File::get($fallbackPath);
                $realPath = $fallbackPath;
            }
        }

        if (! is_string($content) || $content === '') {
            return null;
        }

        $extension = strtolower(pathinfo($spatialMap->file_path, PATHINFO_EXTENSION));
        $isZipMagic = strncmp($content, "PK\x03\x04", 4) === 0;

        // 1. If stored as KMZ (or ZIP binary)
        if ($extension === 'kmz' || $isZipMagic) {
            try {
                $kmlStrings = $this->extractKmlStringsFromKmz($realPath ?? '', $content);
                $mergedFeatures = [];
                foreach ($kmlStrings as $kmlXml) {
                    $converted = $this->convertKmlToGeoJson($kmlXml, $spatialMap->kecamatan);
                    if (isset($converted['features']) && is_array($converted['features'])) {
                        foreach ($converted['features'] as $f) {
                            $mergedFeatures[] = $f;
                        }
                    }
                }

                return [
                    'type' => 'FeatureCollection',
                    'features' => $mergedFeatures,
                ];
            } catch (Exception) {
                return null;
            }
        }

        // 2. If stored as KML (or XML)
        $trimmed = ltrim($content, "\xEF\xBB\xBF \t\n\r\0\x0B");
        if ($extension === 'kml' || str_starts_with($trimmed, '<?xml') || str_starts_with($trimmed, '<kml')) {
            try {
                return $this->convertKmlToGeoJson($content, $spatialMap->kecamatan);
            } catch (Exception) {
                return null;
            }
        }

        // 3. Default: Parse as GeoJSON
        /** @var mixed $decoded */
        $decoded = json_decode($content, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Ensure initial per-Kecamatan LP2B and LSD maps exist so the public map and coordinate checker work immediately.
     */
    public function ensureDefaultMapsExist(): void
    {
        if (SpatialMap::query()->exists()) {
            return;
        }

        $desaGeo = $this->loadBaseMapGeoJson('indramayu_desa.json');
        $features = is_array($desaGeo['features'] ?? null) ? $desaGeo['features'] : [];

        if (count($features) === 0) {
            return;
        }

        $sampleKecamatanList = [
            'HAURGEULIS',
            'INDRAMAYU',
            'LOSARANG',
            'SINDANG',
            'JATIBARANG',
            'ANJATAN',
        ];

        $featuresByKecamatan = [];
        foreach ($features as $feature) {
            if (! is_array($feature) || ! isset($feature['geometry'])) {
                continue;
            }

            $props = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];
            $kec = strtoupper(trim((string) ($props['KECAMATAN'] ?? '')));

            if (in_array($kec, $sampleKecamatanList, true)) {
                $featuresByKecamatan[$kec][] = $feature;
            }
        }

        foreach ($featuresByKecamatan as $kecamatan => $kecFeatures) {
            $lp2bFeatures2026 = [];
            $lsdFeatures2026 = [];

            foreach ($kecFeatures as $idx => $feature) {
                $props = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];
                $luasHa = (float) ($props['Luas_Ha'] ?? 200.0);

                // LSD polygons for this Kecamatan
                if ($idx % 2 === 0) {
                    $lsdFeatures2026[] = [
                        'type' => 'Feature',
                        'properties' => array_merge($props, [
                            'KECAMATAN' => $kecamatan,
                            'STATUS_LAHAN' => 'LSD (Lahan Sawah yang Dilindungi)',
                            'TAHUN_PETA' => 2026,
                            'Luas_Ha' => round($luasHa * 0.85, 2),
                        ]),
                        'geometry' => $feature['geometry'],
                    ];
                }

                // LP2B polygons for this Kecamatan
                if ($idx % 3 !== 1) {
                    $lp2bFeatures2026[] = [
                        'type' => 'Feature',
                        'properties' => array_merge($props, [
                            'KECAMATAN' => $kecamatan,
                            'STATUS_LAHAN' => 'LP2B (Lahan Pertanian Pangan Berkelanjutan)',
                            'TAHUN_PETA' => 2026,
                            'Luas_Ha' => round($luasHa * 0.72, 2),
                        ]),
                        'geometry' => $feature['geometry'],
                    ];
                }
            }

            $slugKec = Str::slug($kecamatan);

            if (count($lp2bFeatures2026) > 0) {
                $rawLp2b = (string) json_encode([
                    'type' => 'FeatureCollection',
                    'features' => $lp2bFeatures2026,
                ], JSON_UNESCAPED_SLASHES);

                $analysisLp2b = $this->parseAndAnalyzeGeoJson($rawLp2b, $kecamatan);
                $fileLp2b = "spatial-maps/lp2b_{$slugKec}_2026.geojson";
                Storage::disk('public')->put($fileLp2b, $rawLp2b);

                SpatialMap::query()->create([
                    'type' => SpatialMap::TYPE_LP2B,
                    'year' => 2026,
                    'kecamatan' => $kecamatan,
                    'name' => "Peta LP2B Kec. {$kecamatan} Tahun 2026",
                    'description' => "Data spasial Lahan Pertanian Pangan Berkelanjutan (LP2B) Kecamatan {$kecamatan} pemutakhiran tahun 2026.",
                    'file_path' => $fileLp2b,
                    'original_filename' => "lp2b_{$slugKec}_2026.geojson",
                    'feature_count' => $analysisLp2b['feature_count'],
                    'total_area_ha' => $analysisLp2b['total_area_ha'],
                    'bbox' => $analysisLp2b['bbox'],
                    'is_active' => true,
                ]);
            }

            if (count($lsdFeatures2026) > 0) {
                $rawLsd = (string) json_encode([
                    'type' => 'FeatureCollection',
                    'features' => $lsdFeatures2026,
                ], JSON_UNESCAPED_SLASHES);

                $analysisLsd = $this->parseAndAnalyzeGeoJson($rawLsd, $kecamatan);
                $fileLsd = "spatial-maps/lsd_{$slugKec}_2026.geojson";
                Storage::disk('public')->put($fileLsd, $rawLsd);

                SpatialMap::query()->create([
                    'type' => SpatialMap::TYPE_LSD,
                    'year' => 2026,
                    'kecamatan' => $kecamatan,
                    'name' => "Peta LSD Kec. {$kecamatan} Tahun 2026",
                    'description' => "Data spasial Lahan Sawah yang Dilindungi (LSD) Kecamatan {$kecamatan} pemutakhiran tahun 2026.",
                    'file_path' => $fileLsd,
                    'original_filename' => "lsd_{$slugKec}_2026.geojson",
                    'feature_count' => $analysisLsd['feature_count'],
                    'total_area_ha' => $analysisLsd['total_area_ha'],
                    'bbox' => $analysisLsd['bbox'],
                    'is_active' => true,
                ]);
            }
        }
    }

    /**
     * Find the first feature in a GeoJSON FeatureCollection containing the given (latitude, longitude).
     *
     * @param  array<string, mixed>  $geoJson
     * @return array<string, mixed>|null
     */
    public function findMatchingFeature(float $latitude, float $longitude, array $geoJson): ?array
    {
        $features = $geoJson['features'] ?? [];
        if (! is_array($features)) {
            return null;
        }

        foreach ($features as $feature) {
            if (! is_array($feature) || ! isset($feature['geometry']) || ! is_array($feature['geometry'])) {
                continue;
            }

            if ($this->isPointInGeometry($latitude, $longitude, $feature['geometry'])) {
                $props = is_array($feature['properties'] ?? null) ? $feature['properties'] : [];

                return $props;
            }
        }

        return null;
    }

    /**
     * Check if a point (latitude, longitude) is inside a GeoJSON Polygon or MultiPolygon geometry.
     *
     * @param  array<string, mixed>  $geometry
     */
    public function isPointInGeometry(float $latitude, float $longitude, array $geometry): bool
    {
        $type = $geometry['type'] ?? '';
        $coordinates = $geometry['coordinates'] ?? null;

        if (! is_array($coordinates)) {
            return false;
        }

        if ($type === 'Polygon') {
            return $this->isPointInPolygonRings($latitude, $longitude, $coordinates);
        }

        if ($type === 'MultiPolygon') {
            foreach ($coordinates as $polygonRings) {
                if (is_array($polygonRings) && $this->isPointInPolygonRings($latitude, $longitude, $polygonRings)) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Check if point is inside outer ring and NOT inside any interior hole rings.
     *
     * @param  array<int, mixed>  $rings
     */
    private function isPointInPolygonRings(float $latitude, float $longitude, array $rings): bool
    {
        if (count($rings) === 0 || ! is_array($rings[0])) {
            return false;
        }

        if (! $this->isPointInLinearRing($latitude, $longitude, $rings[0])) {
            return false;
        }

        $ringCount = count($rings);
        for ($i = 1; $i < $ringCount; $i++) {
            if (is_array($rings[$i]) && $this->isPointInLinearRing($latitude, $longitude, $rings[$i])) {
                return false;
            }
        }

        return true;
    }

    /**
     * Ray-casting algorithm for a single linear ring of [lng, lat] coordinates.
     *
     * @param  array<int, mixed>  $ring
     */
    private function isPointInLinearRing(float $latitude, float $longitude, array $ring): bool
    {
        $inside = false;
        $count = count($ring);

        if ($count < 3) {
            return false;
        }

        for ($i = 0, $j = $count - 1; $i < $count; $j = $i++) {
            $pi = $ring[$i];
            $pj = $ring[$j];

            if (! is_array($pi) || ! is_array($pj) || count($pi) < 2 || count($pj) < 2) {
                continue;
            }

            $xi = (float) $pi[0];
            $yi = (float) $pi[1];
            $xj = (float) $pj[0];
            $yj = (float) $pj[1];

            $intersect = (($yi > $latitude) !== ($yj > $latitude))
                && ($longitude < ($xj - $xi) * ($latitude - $yi) / (($yj - $yi) ?: 1e-12) + $xi);

            if ($intersect) {
                $inside = ! $inside;
            }
        }

        return $inside;
    }

    /**
     * Extract area in hectares from common GeoJSON feature property keys.
     *
     * @param  array<string, mixed>  $properties
     */
    private function extractAreaHaFromProperties(array $properties): ?float
    {
        $keys = ['Luas_Ha', 'LUAS_HA', 'luas_ha', 'area_ha', 'AREA_HA', 'Luas', 'LUAS', 'luas'];

        foreach ($keys as $key) {
            if (isset($properties[$key]) && is_numeric($properties[$key]) && (float) $properties[$key] > 0) {
                return (float) $properties[$key];
            }
        }

        return null;
    }

    /**
     * Estimate polygon area in hectares from WGS84 coordinates using planar equirectangular approximation.
     *
     * @param  array<int, mixed>  $coords
     */
    private function estimateGeometryAreaHa(string $geomType, array $coords): float
    {
        if ($geomType === 'Polygon') {
            return $this->estimatePolygonRingsAreaHa($coords);
        }

        if ($geomType === 'MultiPolygon') {
            $total = 0.0;
            foreach ($coords as $polygonRings) {
                if (is_array($polygonRings)) {
                    $total += $this->estimatePolygonRingsAreaHa($polygonRings);
                }
            }

            return $total;
        }

        return 0.0;
    }

    /**
     * @param  array<int, mixed>  $rings
     */
    private function estimatePolygonRingsAreaHa(array $rings): float
    {
        if (! isset($rings[0]) || ! is_array($rings[0])) {
            return 0.0;
        }

        $outer = $this->estimateRingAreaHa($rings[0]);
        $holes = 0.0;
        $count = count($rings);

        for ($i = 1; $i < $count; $i++) {
            if (is_array($rings[$i])) {
                $holes += $this->estimateRingAreaHa($rings[$i]);
            }
        }

        return max(0.0, $outer - $holes);
    }

    /**
     * @param  array<int, mixed>  $ring
     */
    private function estimateRingAreaHa(array $ring): float
    {
        $count = count($ring);
        if ($count < 3) {
            return 0.0;
        }

        $area = 0.0;
        $metersPerDegreeLat = 111320.0;

        for ($i = 0, $j = $count - 1; $i < $count; $j = $i++) {
            if (! is_array($ring[$i]) || ! is_array($ring[$j]) || count($ring[$i]) < 2 || count($ring[$j]) < 2) {
                continue;
            }

            $lng1 = (float) $ring[$j][0];
            $lat1 = (float) $ring[$j][1];
            $lng2 = (float) $ring[$i][0];
            $lat2 = (float) $ring[$i][1];

            $avgLatRad = deg2rad(($lat1 + $lat2) / 2.0);
            $x1 = $lng1 * $metersPerDegreeLat * cos($avgLatRad);
            $y1 = $lat1 * $metersPerDegreeLat;
            $x2 = $lng2 * $metersPerDegreeLat * cos($avgLatRad);
            $y2 = $lat2 * $metersPerDegreeLat;

            $area += ($x1 * $y2) - ($x2 * $y1);
        }

        $sqMeters = abs($area) / 2.0;

        return $sqMeters / 10000.0;
    }

    /**
     * Recursively expand bounding box from nested GeoJSON coordinate arrays.
     *
     * @param  array<int, mixed>  $coords
     */
    private function expandBoundsFromCoordinates(
        array $coords,
        float &$minLng,
        float &$minLat,
        float &$maxLng,
        float &$maxLat,
    ): void {
        if (isset($coords[0]) && is_numeric($coords[0]) && isset($coords[1]) && is_numeric($coords[1])) {
            $lng = (float) $coords[0];
            $lat = (float) $coords[1];
            $minLng = min($minLng, $lng);
            $minLat = min($minLat, $lat);
            $maxLng = max($maxLng, $lng);
            $maxLat = max($maxLat, $lat);

            return;
        }

        foreach ($coords as $child) {
            if (is_array($child)) {
                $this->expandBoundsFromCoordinates($child, $minLng, $minLat, $maxLng, $maxLat);
            }
        }
    }
}
