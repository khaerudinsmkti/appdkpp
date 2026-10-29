<?php

namespace App\Http\Controllers;

use App\Http\Requests\CheckCoordinateRequest;
use App\Models\SpatialMap;
use App\Services\GeoJsonSpatialService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Fortify\Features;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PublicMapController extends Controller
{
    public function __construct(public GeoJsonSpatialService $spatialService) {}

    /**
     * Display the public GIS dashboard with LP2B, LSD, Kecamatan filter, legend, and coordinate checker.
     */
    public function index(): Response
    {
        $this->spatialService->ensureDefaultMapsExist();

        $activeMaps = SpatialMap::query()
            ->active()
            ->orderByDesc('year')
            ->orderBy('kecamatan')
            ->orderByDesc('id')
            ->get()
            ->map(fn (SpatialMap $map) => [
                'id' => $map->id,
                'type' => $map->type,
                'year' => $map->year,
                'kecamatan' => $map->kecamatan,
                'name' => $map->name,
                'description' => $map->description,
                'feature_count' => $map->feature_count,
                'total_area_ha' => $map->total_area_ha,
                'bbox' => $map->bbox,
                'geojson_url' => route('peta.layer-geojson', $map),
            ]);

        $availableYears = $activeMaps
            ->pluck('year')
            ->unique()
            ->sortDesc()
            ->values()
            ->all();

        return Inertia::render('welcome', [
            'canRegister' => Features::enabled(Features::registration()),
            'spatialMaps' => $activeMaps,
            'availableYears' => $availableYears,
            'defaultYear' => $availableYears[0] ?? (int) date('Y'),
            'kecamatanList' => $this->spatialService->getIndramayuKecamatanList(),
        ]);
    }

    /**
     * Serve the base maps `/peta/indramayu_kecamatan.json` and `/peta/indramayu_desa.json`.
     */
    public function baseMap(string $filename): BinaryFileResponse|JsonResponse
    {
        $allowedFiles = [
            'indramayu_kecamatan.json',
            'indramayu_desa.json',
        ];

        if (! in_array($filename, $allowedFiles, true)) {
            abort(404, 'Peta dasar tidak ditemukan.');
        }

        $path = base_path('Peta'.DIRECTORY_SEPARATOR.$filename);

        if (! File::exists($path)) {
            return response()->json([
                'type' => 'FeatureCollection',
                'features' => [],
            ]);
        }

        return response()->file($path, [
            'Content-Type' => 'application/geo+json; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /**
     * Serve the GeoJSON content for a specific LP2B or LSD SpatialMap layer (per Kecamatan).
     */
    public function layerGeoJson(SpatialMap $spatialMap): JsonResponse
    {
        $geoJson = $this->spatialService->loadSpatialMapGeoJson($spatialMap);

        if (! $geoJson) {
            return response()->json([
                'type' => 'FeatureCollection',
                'features' => [],
            ]);
        }

        return response()->json($geoJson);
    }

    /**
     * Serve the combined GeoJSON across all active Kecamatan for a given type (LP2B / LSD) and year.
     */
    public function combinedGeoJson(Request $request, string $type, int $year): \Illuminate\Http\Response|JsonResponse
    {
        $kecamatan = $request->query('kecamatan');
        $normalizedKec = is_string($kecamatan) && strtoupper(trim($kecamatan)) !== 'ALL'
            ? strtoupper(trim($kecamatan))
            : null;

        $cachedFilePath = $this->spatialService->getOrGenerateCombinedGeoJsonFile(
            type: $type,
            year: $year,
            kecamatan: $normalizedKec,
        );

        if ($cachedFilePath && File::exists($cachedFilePath)) {
            $content = File::get($cachedFilePath);

            $acceptEncoding = $request->header('Accept-Encoding', '');
            if (str_contains($acceptEncoding, 'gzip') && function_exists('gzencode')) {
                $gzipped = gzencode($content, 6);

                return response($gzipped, 200, [
                    'Content-Type' => 'application/geo+json; charset=utf-8',
                    'Content-Encoding' => 'gzip',
                    'Content-Length' => (string) strlen($gzipped),
                    'Vary' => 'Accept-Encoding',
                    'Cache-Control' => 'public, max-age=1800',
                ]);
            }

            return response($content, 200, [
                'Content-Type' => 'application/geo+json; charset=utf-8',
                'Content-Length' => (string) strlen($content),
                'Cache-Control' => 'public, max-age=1800',
            ]);
        }

        $combined = $this->spatialService->loadCombinedGeoJson(
            type: $type,
            year: $year,
            kecamatan: $normalizedKec,
        );

        return response()->json($combined);
    }

    /**
     * Check whether a given (latitude, longitude) falls inside LP2B, LSD, Kecamatan, and Desa.
     */
    public function checkCoordinate(CheckCoordinateRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $result = $this->spatialService->checkCoordinate(
            latitude: (float) $validated['latitude'],
            longitude: (float) $validated['longitude'],
            year: isset($validated['year']) ? (int) $validated['year'] : null,
        );

        return response()->json($result);
    }
}
