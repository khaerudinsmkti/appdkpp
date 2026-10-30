<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSpatialMapRequest;
use App\Models\SpatialMap;
use App\Services\GeoJsonSpatialService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SpatialMapController extends Controller
{
    public function __construct(public GeoJsonSpatialService $spatialService) {}

    /**
     * Display the admin management page for per-Kecamatan LP2B and LSD GeoJSON maps.
     */
    public function index(Request $request): Response
    {
        $this->spatialService->ensureDefaultMapsExist();

        $filterType = strtoupper((string) $request->query('type', 'ALL'));
        if (! in_array($filterType, ['ALL', SpatialMap::TYPE_LP2B, SpatialMap::TYPE_LSD], true)) {
            $filterType = 'ALL';
        }

        $maps = SpatialMap::query()
            ->with('uploader:id,name')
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
                'original_filename' => $map->original_filename,
                'file_extension' => strtoupper(pathinfo($map->original_filename ?: $map->file_path, PATHINFO_EXTENSION) ?: 'KMZ'),
                'feature_count' => $map->feature_count,
                'total_area_ha' => $map->total_area_ha,
                'bbox' => $map->bbox,
                'is_active' => $map->is_active,
                'uploader_name' => $map->uploader?->name ?? 'Sistem DKPP',
                'updated_at' => $map->updated_at?->format('d M Y, H:i'),
                'geojson_url' => route('peta.layer-geojson', $map),
                'download_url' => route('spatial-maps.download', $map),
            ]);

        return Inertia::render('admin/spatial-maps/index', [
            'spatialMaps' => $maps,
            'initialFilterType' => $filterType,
            'kecamatanList' => $this->spatialService->getIndramayuKecamatanList(),
            'stats' => [
                'totalMaps' => $maps->count(),
                'lp2bCount' => $maps->where('type', SpatialMap::TYPE_LP2B)->count(),
                'lsdCount' => $maps->where('type', SpatialMap::TYPE_LSD)->count(),
                'activeCount' => $maps->where('is_active', true)->count(),
                'kecamatanCovered' => $maps->where('is_active', true)->pluck('kecamatan')->unique()->count(),
                'latestYear' => $maps->max('year') ?? (int) date('Y'),
            ],
        ]);
    }

    /**
     * Receive a small base64 chunk of converted GeoJSON (or finalize the upload) via GET/POST
     * so PHP Request Startup never creates a temporary file for POST body buffering.
     */
    public function uploadChunk(Request $request): JsonResponse
    {
        if ($request->boolean('finalize')) {
            $validated = $request->validate([
                'upload_id' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9_-]+$/'],
                'type' => ['required', 'string', Rule::in([SpatialMap::TYPE_LP2B, SpatialMap::TYPE_LSD])],
                'year' => ['required', 'integer', 'min:2000', 'max:2100'],
                'kecamatan' => ['required', 'string', 'max:100'],
                'name' => ['required', 'string', 'max:255'],
                'description' => ['nullable', 'string', 'max:1000'],
                'is_active' => ['nullable'],
                'replace_existing' => ['nullable'],
                'original_filename' => ['nullable', 'string', 'max:255'],
                'source_format' => ['nullable', 'string', 'max:20'],
                'payload_encoding' => ['nullable', 'string', 'max:30'],
            ]);

            $uploadId = trim((string) $validated['upload_id']);
            $relativePath = "spatial-chunks/{$uploadId}.part";

            if (! Storage::disk('local')->exists($relativePath)) {
                return response()->json([
                    'ok' => false,
                    'message' => 'Sesi unggah potongan data peta tidak ditemukan. Silakan pilih ulang file KMZ/GeoJSON Anda.',
                ], 422);
            }

            $assembledBase64 = (string) Storage::disk('local')->get($relativePath);
            Storage::disk('local')->delete($relativePath);

            $normalizedBase64 = strtr($assembledBase64, '-_', '+/');
            $decodedBytes = base64_decode($normalizedBase64, true);
            if ($decodedBytes === false || $decodedBytes === '') {
                return response()->json([
                    'ok' => false,
                    'message' => 'Data potongan peta gagal didekode. Silakan coba unggah kembali.',
                ], 422);
            }

            $encoding = strtolower(trim((string) ($validated['payload_encoding'] ?? 'raw-b64')));
            if ($encoding === 'deflate-b64') {
                $inflated = @gzinflate($decodedBytes);
                if (! is_string($inflated) || $inflated === '') {
                    $inflated = @zlib_decode($decodedBytes);
                }
                if (! is_string($inflated) || $inflated === '') {
                    return response()->json([
                        'ok' => false,
                        'message' => 'Gagal mengekstrak kompresi data peta spasial.',
                    ], 422);
                }
                $rawPayload = $inflated;
            } else {
                $rawPayload = $decodedBytes;
            }

            $type = strtoupper(trim((string) $validated['type']));
            $year = (int) $validated['year'];
            $kecamatan = strtoupper(trim((string) $validated['kecamatan']));
            $originalFilename = trim((string) ($validated['original_filename'] ?? ''));

            $ext = strtolower(pathinfo($originalFilename, PATHINFO_EXTENSION));
            if (! in_array($ext, ['kmz', 'kml', 'geojson', 'json'], true)) {
                $sourceFormat = strtolower(trim((string) ($validated['source_format'] ?? 'kmz')));
                $ext = in_array($sourceFormat, ['kmz', 'kml', 'geojson', 'json'], true) ? $sourceFormat : 'kmz';
            }

            if ($originalFilename === '') {
                $originalFilename = sprintf('%s_%s_%d.%s', strtolower($type), Str::slug($kecamatan), $year, $ext);
            }

            try {
                $parsed = $this->spatialService->parseAndAnalyzeRawContent($rawPayload, $originalFilename, $kecamatan);
            } catch (InvalidArgumentException $exception) {
                return response()->json([
                    'ok' => false,
                    'message' => $exception->getMessage(),
                ], 422);
            }

            $slugKec = Str::slug($kecamatan);
            $storedFilename = sprintf(
                'spatial-maps/%s_%s_%d_%s.%s',
                strtolower($type),
                $slugKec ?: 'kecamatan',
                $year,
                Str::lower(Str::random(6)),
                $ext,
            );

            Storage::disk('public')->put($storedFilename, $rawPayload);

            $isActive = filter_var($validated['is_active'] ?? true, FILTER_VALIDATE_BOOLEAN);
            $replaceExisting = filter_var($validated['replace_existing'] ?? true, FILTER_VALIDATE_BOOLEAN);

            if ($isActive && $replaceExisting) {
                SpatialMap::query()
                    ->where('type', $type)
                    ->where('year', $year)
                    ->where('kecamatan', $kecamatan)
                    ->update(['is_active' => false]);
            }

            SpatialMap::query()->create([
                'type' => $type,
                'year' => $year,
                'kecamatan' => $kecamatan,
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'file_path' => $storedFilename,
                'original_filename' => $originalFilename,
                'feature_count' => $parsed['feature_count'],
                'total_area_ha' => $parsed['total_area_ha'],
                'bbox' => $parsed['bbox'],
                'is_active' => $isActive,
                'uploaded_by' => $request->user()?->id,
            ]);

            $this->spatialService->clearCombinedGeoJsonCache($type);

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "File {$originalFilename} (Peta {$type} Kec. {$kecamatan} Tahun {$year}) berhasil diunggah dan disimpan dalam format aslinya ({$parsed['feature_count']} poligon).",
            ]);

            return response()->json([
                'ok' => true,
                'redirect_url' => route('spatial-maps.index', ['type' => $type]),
            ]);
        }

        $validated = $request->validate([
            'upload_id' => ['required', 'string', 'max:100', 'regex:/^[A-Za-z0-9_-]+$/'],
            'chunk_index' => ['required', 'integer', 'min:0', 'max:10000'],
            'chunk_data' => ['required', 'string', 'max:14000'],
        ]);

        $uploadId = (string) $validated['upload_id'];
        $chunkIndex = (int) $validated['chunk_index'];
        $chunkData = (string) $validated['chunk_data'];

        $relativePath = "spatial-chunks/{$uploadId}.part";
        $fullPath = Storage::disk('local')->path($relativePath);

        if (! is_dir(dirname($fullPath))) {
            mkdir(dirname($fullPath), 0755, true);
        }

        if ($chunkIndex === 0) {
            file_put_contents($fullPath, $chunkData);
        } else {
            file_put_contents($fullPath, $chunkData, FILE_APPEND);
        }

        return response()->json([
            'ok' => true,
            'chunk_index' => $chunkIndex,
        ]);
    }

    /**
     * Store a newly uploaded per-Kecamatan LP2B or LSD map (.kmz, .kml, .geojson, or .json).
     */
    public function store(StoreSpatialMapRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $file = $request->file('geojson_file');
        $geojsonPayload = $request->input('geojson_payload');
        $uploadId = $request->input('upload_id');

        $type = strtoupper(trim((string) $validated['type']));
        $year = (int) $validated['year'];
        $kecamatan = strtoupper(trim((string) $validated['kecamatan']));

        if (is_string($uploadId) && trim($uploadId) !== '') {
            $relativePath = 'spatial-chunks/'.trim($uploadId).'.part';
            if (! Storage::disk('local')->exists($relativePath)) {
                throw ValidationException::withMessages([
                    'geojson_file' => 'Sesi unggah potongan data peta tidak ditemukan. Silakan pilih ulang file KMZ/GeoJSON Anda.',
                ]);
            }

            $assembledBase64 = (string) Storage::disk('local')->get($relativePath);
            Storage::disk('local')->delete($relativePath);

            $decodedBytes = base64_decode($assembledBase64, true);
            if ($decodedBytes === false || $decodedBytes === '') {
                throw ValidationException::withMessages([
                    'geojson_file' => 'Data potongan peta gagal didekode. Silakan coba unggah kembali.',
                ]);
            }

            $encoding = strtolower(trim((string) ($validated['payload_encoding'] ?? 'raw-b64')));
            if ($encoding === 'deflate-b64') {
                $inflated = @gzinflate($decodedBytes);
                if (! is_string($inflated) || $inflated === '') {
                    $inflated = @zlib_decode($decodedBytes);
                }
                if (! is_string($inflated) || $inflated === '') {
                    throw ValidationException::withMessages([
                        'geojson_file' => 'Gagal mengekstrak kompresi data peta spasial.',
                    ]);
                }
                $geojsonPayload = $inflated;
            } else {
                $geojsonPayload = $decodedBytes;
            }
        }

        $storedPayload = '';

        if (is_string($geojsonPayload) && trim($geojsonPayload) !== '') {
            $originalFilename = trim((string) ($validated['original_filename'] ?? ''));
            $ext = strtolower(pathinfo($originalFilename, PATHINFO_EXTENSION));
            if (! in_array($ext, ['kmz', 'kml', 'geojson', 'json'], true)) {
                $ext = 'kmz';
            }

            if ($originalFilename === '') {
                $originalFilename = sprintf('%s_%s_%d.%s', strtolower($type), Str::slug($kecamatan), $year, $ext);
            }

            try {
                $analysis = $this->spatialService->parseAndAnalyzeRawContent($geojsonPayload, $originalFilename, $kecamatan);
            } catch (InvalidArgumentException $exception) {
                throw ValidationException::withMessages([
                    'geojson_file' => $exception->getMessage(),
                ]);
            }

            $storedPayload = $geojsonPayload;
        } elseif ($file) {
            $originalFilename = $file->getClientOriginalName();
            $ext = strtolower(pathinfo($originalFilename, PATHINFO_EXTENSION));
            if (! in_array($ext, ['kmz', 'kml', 'geojson', 'json'], true)) {
                $ext = 'kmz';
            }

            $rawContent = $file->get();

            try {
                $analysis = $this->spatialService->parseAndAnalyzeRawContent($rawContent, $originalFilename, $kecamatan, $file->getRealPath());
            } catch (InvalidArgumentException $exception) {
                throw ValidationException::withMessages([
                    'geojson_file' => $exception->getMessage(),
                ]);
            }

            $storedPayload = $rawContent;
        } else {
            throw ValidationException::withMessages([
                'geojson_file' => 'File peta spasial (.kmz, .kml, .geojson, atau .json) tidak ditemukan.',
            ]);
        }

        $slugKec = Str::slug($kecamatan);
        $storedFilename = sprintf(
            'spatial-maps/%s_%s_%d_%s.%s',
            strtolower($type),
            $slugKec ?: 'kecamatan',
            $year,
            Str::lower(Str::random(6)),
            $ext,
        );

        Storage::disk('public')->put($storedFilename, $storedPayload);

        $isActive = (bool) ($validated['is_active'] ?? true);
        $replaceExisting = (bool) ($validated['replace_existing'] ?? true);

        if ($isActive && $replaceExisting) {
            SpatialMap::query()
                ->where('type', $type)
                ->where('year', $year)
                ->where('kecamatan', $kecamatan)
                ->update(['is_active' => false]);
        }

        SpatialMap::query()->create([
            'type' => $type,
            'year' => $year,
            'kecamatan' => $kecamatan,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'file_path' => $storedFilename,
            'original_filename' => $originalFilename,
            'feature_count' => $analysis['feature_count'],
            'total_area_ha' => $analysis['total_area_ha'],
            'bbox' => $analysis['bbox'],
            'is_active' => $isActive,
            'uploaded_by' => $request->user()?->id,
        ]);

        $this->spatialService->clearCombinedGeoJsonCache($type);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "File {$originalFilename} (Peta {$type} Kec. {$kecamatan} Tahun {$year}) berhasil diunggah dan disimpan dalam format aslinya ({$analysis['feature_count']} poligon).",
        ]);

        return to_route('spatial-maps.index', ['type' => $type]);
    }

    /**
     * Convert an uploaded KMZ, KML, or GeoJSON file into normalized GeoJSON for instant preview or download.
     */
    public function convertKmz(Request $request): JsonResponse
    {
        $request->validate([
            'spatial_file' => ['required', 'file', 'max:51200'],
            'kecamatan' => ['nullable', 'string', 'max:100'],
        ], [
            'spatial_file.required' => 'Pilih file KMZ, KML, atau GeoJSON terlebih dahulu.',
            'spatial_file.max' => 'Ukuran file maksimal 50 MB.',
        ]);

        $file = $request->file('spatial_file');
        if (! $file) {
            return response()->json([
                'message' => 'File tidak ditemukan.',
            ], 422);
        }

        $kecamatan = $request->input('kecamatan') ? strtoupper(trim((string) $request->input('kecamatan'))) : null;

        try {
            $analysis = $this->spatialService->parseAndAnalyzeUploadedFile($file, $kecamatan);
        } catch (InvalidArgumentException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], 422);
        }

        $originalName = pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME);
        $convertedFilename = Str::slug($originalName ?: 'hasil_konversi').'.geojson';

        return response()->json([
            'geojson' => $analysis['geojson'],
            'feature_count' => $analysis['feature_count'],
            'total_area_ha' => $analysis['total_area_ha'],
            'bbox' => $analysis['bbox'],
            'source_format' => $analysis['source_format'],
            'converted_filename' => $convertedFilename,
        ]);
    }

    /**
     * Download the original uploaded spatial file (.kmz, .kml, .geojson).
     */
    public function downloadOriginal(SpatialMap $spatialMap): BinaryFileResponse|\Illuminate\Http\Response
    {
        if (! Storage::disk('public')->exists($spatialMap->file_path)) {
            abort(404, 'File peta tidak ditemukan di penyimpanan server.');
        }

        $fullPath = Storage::disk('public')->path($spatialMap->file_path);
        $downloadName = $spatialMap->original_filename ?: basename($spatialMap->file_path);

        return response()->download($fullPath, $downloadName);
    }

    /**
     * Toggle the active status of a SpatialMap.
     */
    public function toggleActive(SpatialMap $spatialMap): RedirectResponse
    {
        $spatialMap->update([
            'is_active' => ! $spatialMap->is_active,
        ]);

        $this->spatialService->clearCombinedGeoJsonCache($spatialMap->type);

        $statusLabel = $spatialMap->is_active ? 'diaktifkan' : 'dinonaktifkan';

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Peta {$spatialMap->name} berhasil {$statusLabel}.",
        ]);

        return back();
    }

    /**
     * Delete a SpatialMap and its stored GeoJSON file.
     */
    public function destroy(SpatialMap $spatialMap): RedirectResponse
    {
        $name = $spatialMap->name;
        $type = $spatialMap->type;

        if (Storage::disk('public')->exists($spatialMap->file_path)) {
            Storage::disk('public')->delete($spatialMap->file_path);
        }

        $spatialMap->delete();

        $this->spatialService->clearCombinedGeoJsonCache($type);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Peta {$name} berhasil dihapus.",
        ]);

        return back();
    }
}
