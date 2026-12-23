<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CropCommodity;
use App\Models\VillageCropReport;
use App\Services\IndramayuVillageGeoService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CropMonitoringController extends Controller
{
    public function index(Request $request): Response
    {
        $directory = IndramayuVillageGeoService::getDirectory();

        $search = trim((string) $request->input('search', ''));
        $kecamatan = strtoupper(trim((string) $request->input('kecamatan', 'ALL')));
        $season = strtoupper(trim((string) $request->input('season', 'ALL')));
        $scopeLevel = strtolower(trim((string) $request->input('scope_level', 'ALL')));
        $year = $request->filled('year') ? (int) $request->input('year') : null;
        $perPage = (int) $request->integer('per_page', 15);
        if (! in_array($perPage, [15, 30, 50, 100], true)) {
            $perPage = 15;
        }

        $query = VillageCropReport::query()
            ->with('commodity:id,name,harvest_days,default_productivity_ton_ha');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('desa', 'like', "%{$search}%")
                    ->orWhere('kecamatan', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%");
            });
        }

        if ($kecamatan !== '' && $kecamatan !== 'ALL') {
            $query->where('kecamatan', $kecamatan);
        }

        if (in_array($season, ['MT1', 'MT2', 'MT3'], true)) {
            $query->where('season_type', $season);
        }

        if (in_array($scopeLevel, ['desa', 'kecamatan'], true)) {
            $query->where('scope_level', $scopeLevel);
        }

        if ($year) {
            $query->where('season_year', $year);
        }

        $reports = $query
            ->orderByDesc('season_year')
            ->orderBy('expected_harvest_date')
            ->orderBy('kecamatan')
            ->orderByRaw('CASE WHEN scope_level = ? THEN 0 ELSE 1 END', ['kecamatan'])
            ->orderBy('desa')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (VillageCropReport $r) => [
                'id' => $r->id,
                'scope_level' => $r->scope_level ?: ($r->desa ? 'desa' : 'kecamatan'),
                'kecamatan' => $r->kecamatan,
                'desa' => $r->desa,
                'commodity_id' => $r->commodity_id,
                'commodity_name' => $r->commodity?->name ?? '-',
                'harvest_days' => $r->commodity?->harvest_days ?? 115,
                'season_year' => $r->season_year,
                'season_type' => $r->season_type,
                'planting_date' => $r->planting_date?->format('Y-m-d'),
                'expected_harvest_date' => $r->expected_harvest_date?->format('Y-m-d'),
                'planting_area_ha' => round($r->planting_area_ha, 2),
                'drought_area_ha' => round($r->drought_area_ha, 2),
                'puso_area_ha' => round($r->puso_area_ha, 2),
                'drought_severity' => $r->drought_severity ?? 'none',
                'notes' => $r->notes,
            ]);

        $summary = [
            'totalReports' => VillageCropReport::count(),
            'totalPlantingHa' => round((float) VillageCropReport::sum('planting_area_ha'), 2),
            'totalDroughtHa' => round((float) VillageCropReport::sum('drought_area_ha'), 2),
            'totalPusoHa' => round((float) VillageCropReport::sum('puso_area_ha'), 2),
            'readySoonCount' => VillageCropReport::query()
                ->whereBetween('expected_harvest_date', [
                    now()->subDays(14)->toDateString(),
                    now()->addDays(14)->toDateString(),
                ])
                ->count(),
        ];

        $commodities = CropCommodity::query()
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'harvest_days', 'default_productivity_ton_ha', 'is_active']);

        return Inertia::render('admin/crop-monitoring/index', [
            'reports' => $reports,
            'summary' => $summary,
            'commodities' => $commodities,
            'kecamatanList' => $directory['kecamatanList'],
            'villagesByKecamatan' => $directory['villagesByKecamatan'],
            'filters' => [
                'search' => $search,
                'kecamatan' => $kecamatan,
                'season' => $season,
                'scope_level' => in_array($scopeLevel, ['desa', 'kecamatan'], true) ? $scopeLevel : 'ALL',
                'year' => $year,
                'per_page' => $perPage,
            ],
            'currentYear' => (int) now()->year,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateReport($request);
        $commodity = CropCommodity::findOrFail($validated['commodity_id']);

        $plantingDate = Carbon::parse($validated['planting_date']);
        $expectedHarvestDate = ! empty($validated['expected_harvest_date'])
            ? Carbon::parse($validated['expected_harvest_date'])
            : $plantingDate->copy()->addDays($commodity->harvest_days);

        $scopeLevel = $validated['scope_level'];

        VillageCropReport::create([
            'scope_level' => $scopeLevel,
            'kecamatan' => strtoupper(trim($validated['kecamatan'])),
            'desa' => $scopeLevel === 'kecamatan' ? null : strtoupper(trim((string) $validated['desa'])),
            'commodity_id' => $commodity->id,
            'season_year' => (int) $validated['season_year'],
            'season_type' => $validated['season_type'],
            'planting_date' => $plantingDate->toDateString(),
            'expected_harvest_date' => $expectedHarvestDate->toDateString(),
            'planting_area_ha' => (float) $validated['planting_area_ha'],
            'drought_area_ha' => (float) ($validated['drought_area_ha'] ?? 0),
            'puso_area_ha' => (float) ($validated['puso_area_ha'] ?? 0),
            'drought_severity' => $validated['drought_severity'] ?? 'none',
            'notes' => $validated['notes'] ?? null,
            'created_by' => $request->user()?->id,
        ]);

        return back()->with('status', 'Data luas tanam & perkiraan panen berhasil ditambahkan.');
    }

    public function update(Request $request, VillageCropReport $report): RedirectResponse
    {
        $validated = $this->validateReport($request);
        $commodity = CropCommodity::findOrFail($validated['commodity_id']);

        $plantingDate = Carbon::parse($validated['planting_date']);
        $expectedHarvestDate = ! empty($validated['expected_harvest_date'])
            ? Carbon::parse($validated['expected_harvest_date'])
            : $plantingDate->copy()->addDays($commodity->harvest_days);

        $scopeLevel = $validated['scope_level'];

        $report->update([
            'scope_level' => $scopeLevel,
            'kecamatan' => strtoupper(trim($validated['kecamatan'])),
            'desa' => $scopeLevel === 'kecamatan' ? null : strtoupper(trim((string) $validated['desa'])),
            'commodity_id' => $commodity->id,
            'season_year' => (int) $validated['season_year'],
            'season_type' => $validated['season_type'],
            'planting_date' => $plantingDate->toDateString(),
            'expected_harvest_date' => $expectedHarvestDate->toDateString(),
            'planting_area_ha' => (float) $validated['planting_area_ha'],
            'drought_area_ha' => (float) ($validated['drought_area_ha'] ?? 0),
            'puso_area_ha' => (float) ($validated['puso_area_ha'] ?? 0),
            'drought_severity' => $validated['drought_severity'] ?? 'none',
            'notes' => $validated['notes'] ?? null,
        ]);

        return back()->with('status', 'Data laporan berhasil diperbarui.');
    }

    public function destroy(VillageCropReport $report): RedirectResponse
    {
        $report->delete();

        return back()->with('status', 'Data laporan desa berhasil dihapus.');
    }

    public function storeCommodity(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'harvest_days' => ['required', 'integer', 'min:30', 'max:365'],
            'default_productivity_ton_ha' => ['required', 'numeric', 'min:0.1', 'max:100'],
        ]);

        $slug = Str::slug($validated['name']);
        if (CropCommodity::where('slug', $slug)->exists()) {
            $slug .= '-'.Str::lower(Str::random(4));
        }

        CropCommodity::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'harvest_days' => (int) $validated['harvest_days'],
            'default_productivity_ton_ha' => (float) $validated['default_productivity_ton_ha'],
            'is_active' => true,
        ]);

        return back()->with('status', 'Master komoditas & umur panen (HST) berhasil ditambahkan.');
    }

    public function templateCsv(): StreamedResponse
    {
        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_tanam_kekeringan_puso_indramayu.csv"',
        ];

        return response()->stream(function () {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'kecamatan',
                'desa',
                'komoditas_slug',
                'tahun',
                'musim_tanam',
                'tanggal_tanam',
                'luas_tanam_ha',
                'luas_kekeringan_ha',
                'luas_puso_ha',
                'tingkat_kekeringan',
                'catatan',
            ]);
            fputcsv($out, [
                'HAURGEULIS',
                'HAURKOLOT',
                'padi-inpari-32',
                (string) now()->year,
                'MT1',
                now()->subDays(95)->toDateString(),
                '185.50',
                '12.00',
                '2.50',
                'ringan',
                'Contoh data laporan PPL desa',
            ]);
            fputcsv($out, [
                'HAURGEULIS',
                '',
                'padi-inpari-32',
                (string) now()->year,
                'MT1',
                now()->subDays(80)->toDateString(),
                '1450.00',
                '45.00',
                '5.00',
                'ringan',
                'Contoh laporan level KECAMATAN (kosongkan kolom desa)',
            ]);
            fclose($out);
        }, 200, $headers);
    }

    public function importCsv(Request $request): RedirectResponse
    {
        $request->validate([
            'csv_file' => ['required', 'file', 'mimes:csv,txt', 'max:5120'],
        ]);

        $file = $request->file('csv_file');
        $handle = fopen($file->getRealPath(), 'r');
        if (! $handle) {
            return back()->withErrors(['csv_file' => 'Gagal membaca file CSV.']);
        }

        $commoditiesBySlug = CropCommodity::all()->keyBy('slug');
        $defaultCommodity = $commoditiesBySlug->first();
        if (! $defaultCommodity) {
            fclose($handle);

            return back()->withErrors(['csv_file' => 'Master komoditas masih kosong.']);
        }

        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);

            return back()->withErrors(['csv_file' => 'File CSV kosong.']);
        }

        $imported = 0;
        while (($row = fgetcsv($handle)) !== false) {
            if (count($row) < 7) {
                continue;
            }

            $kec = strtoupper(trim((string) ($row[0] ?? '')));
            $desaRaw = strtoupper(trim((string) ($row[1] ?? '')));
            if ($kec === '') {
                continue;
            }
            $isKecamatanScope = $desaRaw === '' || in_array($desaRaw, ['SEMUA', 'ALL', 'KECAMATAN'], true);
            $scopeLevel = $isKecamatanScope ? 'kecamatan' : 'desa';
            $desa = $isKecamatanScope ? null : $desaRaw;

            $slug = trim((string) ($row[2] ?? ''));
            $commodity = $commoditiesBySlug->get($slug) ?? $defaultCommodity;

            $year = (int) ($row[3] ?: now()->year);
            $season = strtoupper(trim((string) ($row[4] ?: 'MT1')));
            if (! in_array($season, ['MT1', 'MT2', 'MT3'], true)) {
                $season = 'MT1';
            }

            try {
                $plantingDate = Carbon::parse(trim((string) $row[5]));
            } catch (\Throwable) {
                continue;
            }

            $expectedHarvest = $plantingDate->copy()->addDays($commodity->harvest_days);
            $severity = strtolower(trim((string) ($row[9] ?? 'none')));
            if (! in_array($severity, ['none', 'ringan', 'sedang', 'berat'], true)) {
                $severity = 'none';
            }

            VillageCropReport::updateOrCreate(
                [
                    'scope_level' => $scopeLevel,
                    'kecamatan' => $kec,
                    'desa' => $desa,
                    'commodity_id' => $commodity->id,
                    'season_year' => $year,
                    'season_type' => $season,
                ],
                [
                    'planting_date' => $plantingDate->toDateString(),
                    'expected_harvest_date' => $expectedHarvest->toDateString(),
                    'planting_area_ha' => max(0, (float) ($row[6] ?? 0)),
                    'drought_area_ha' => max(0, (float) ($row[7] ?? 0)),
                    'puso_area_ha' => max(0, (float) ($row[8] ?? 0)),
                    'drought_severity' => $severity,
                    'notes' => isset($row[10]) && trim((string) $row[10]) !== '' ? trim((string) $row[10]) : null,
                    'created_by' => $request->user()?->id,
                ],
            );
            $imported++;
        }

        fclose($handle);

        return back()->with('status', "Berhasil mengimpor {$imported} baris data desa dari CSV.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validateReport(Request $request): array
    {
        return $request->validate([
            'scope_level' => ['required', 'string', 'in:desa,kecamatan'],
            'kecamatan' => ['required', 'string', 'max:100'],
            'desa' => ['required_if:scope_level,desa', 'nullable', 'string', 'max:120'],
            'commodity_id' => ['required', 'integer', 'exists:crop_commodities,id'],
            'season_year' => ['required', 'integer', 'min:2020', 'max:2100'],
            'season_type' => ['required', 'string', 'in:MT1,MT2,MT3'],
            'planting_date' => ['required', 'date'],
            'expected_harvest_date' => ['nullable', 'date', 'after_or_equal:planting_date'],
            'planting_area_ha' => ['required', 'numeric', 'min:0', 'max:100000'],
            'drought_area_ha' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'puso_area_ha' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'drought_severity' => ['nullable', 'string', 'in:none,ringan,sedang,berat'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);
    }
}
