<?php

namespace App\Http\Controllers;

use App\Models\CropCommodity;
use App\Models\SiteSetting;
use App\Models\VillageCropReport;
use App\Services\IndramayuVillageGeoService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class PublicCropMapController extends Controller
{
    public function index(Request $request): Response
    {
        $directory = IndramayuVillageGeoService::getDirectory();

        $availableYears = VillageCropReport::query()
            ->select('season_year')
            ->distinct()
            ->orderByDesc('season_year')
            ->pluck('season_year')
            ->values()
            ->all();

        $defaultYear = $availableYears[0] ?? (int) now()->year;
        $year = (int) $request->integer('year', $defaultYear);
        $season = strtoupper((string) $request->input('season', 'MT1'));
        if (! in_array($season, ['ALL', 'MT1', 'MT2', 'MT3'], true)) {
            $season = 'MT1';
        }
        $commodityId = $request->filled('commodity_id')
            ? (int) $request->input('commodity_id')
            : null;
        $kecamatan = strtoupper(trim((string) $request->input('kecamatan', '')));

        $query = VillageCropReport::query()
            ->with('commodity:id,name,slug,harvest_days,default_productivity_ton_ha')
            ->where('season_year', $year);

        if ($season !== 'ALL') {
            $query->where('season_type', $season);
        }

        if ($commodityId) {
            $query->where('commodity_id', $commodityId);
        }

        if ($kecamatan !== '' && $kecamatan !== 'ALL') {
            $query->where('kecamatan', $kecamatan);
        }

        $reports = $query
            ->orderBy('expected_harvest_date')
            ->orderBy('kecamatan')
            ->orderBy('desa')
            ->get()
            ->map(function (VillageCropReport $r) {
                $effectiveArea = max(0.0, $r->planting_area_ha - $r->puso_area_ha);
                $productivity = $r->commodity?->default_productivity_ton_ha ?? 6.5;

                return [
                    'id' => $r->id,
                    'scope_level' => $r->scope_level ?: ($r->desa ? 'desa' : 'kecamatan'),
                    'kecamatan' => $r->kecamatan,
                    'desa' => $r->desa,
                    'commodity_id' => $r->commodity_id,
                    'commodity_name' => $r->commodity?->name ?? 'Padi',
                    'harvest_days' => $r->commodity?->harvest_days ?? 115,
                    'season_year' => $r->season_year,
                    'season_type' => $r->season_type,
                    'planting_date' => $r->planting_date?->format('Y-m-d'),
                    'expected_harvest_date' => $r->expected_harvest_date?->format('Y-m-d'),
                    'planting_area_ha' => round($r->planting_area_ha, 2),
                    'drought_area_ha' => round($r->drought_area_ha, 2),
                    'puso_area_ha' => round($r->puso_area_ha, 2),
                    'drought_severity' => $r->drought_severity ?? 'none',
                    'estimated_production_ton' => round($effectiveArea * $productivity, 1),
                    'notes' => $r->notes,
                ];
            })
            ->values();

        $commodities = CropCommodity::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'harvest_days', 'default_productivity_ton_ha']);

        return Inertia::render('peta-tanam', [
            'reports' => $reports,
            'commodities' => $commodities,
            'kecamatanList' => $directory['kecamatanList'],
            'villagesByKecamatan' => $directory['villagesByKecamatan'],
            'totalVillages' => 317,
            'totalKecamatan' => 31,
            'availableYears' => count($availableYears) > 0 ? $availableYears : [(int) now()->year],
            'filters' => [
                'year' => $year,
                'season' => $season,
                'commodity_id' => $commodityId,
                'kecamatan' => $kecamatan !== '' ? $kecamatan : 'ALL',
            ],
            'todayDate' => now()->toDateString(),
        ]);
    }

    public function exportPdf(Request $request): HttpResponse
    {
        $year = (int) $request->integer('year', (int) now()->year);
        $season = strtoupper((string) $request->input('season', 'MT1'));
        if (! in_array($season, ['ALL', 'MT1', 'MT2', 'MT3'], true)) {
            $season = 'MT1';
        }
        $commodityId = $request->filled('commodity_id')
            ? (int) $request->input('commodity_id')
            : null;
        $kecamatan = strtoupper(trim((string) $request->input('kecamatan', '')));
        $search = trim((string) $request->input('search', ''));
        $mode = strtolower(trim((string) $request->input('mode', 'harvest')));
        if (! in_array($mode, ['harvest', 'drought', 'puso'], true)) {
            $mode = 'harvest';
        }
        $level = strtolower(trim((string) $request->input('level', 'desa')));
        if (! in_array($level, ['desa', 'kecamatan'], true)) {
            $level = 'desa';
        }
        $phaseFilter = strtolower(trim((string) $request->input('phase', 'all')));
        $validPhases = ['all', 'belum_tanam', 'vegetatif', 'generatif', 'menjelang_panen', 'siap_panen', 'panen_raya', 'pasca_panen'];
        if (! in_array($phaseFilter, $validPhases, true)) {
            $phaseFilter = 'all';
        }
        $refDateStr = (string) $request->input('ref_date', now()->toDateString());
        try {
            $refDate = Carbon::parse($refDateStr)->startOfDay();
        } catch (\Throwable) {
            $refDate = Carbon::today();
        }

        $query = VillageCropReport::query()
            ->with('commodity:id,name,harvest_days,default_productivity_ton_ha')
            ->where('season_year', $year);

        if ($season !== 'ALL') {
            $query->where('season_type', $season);
        }

        if ($commodityId) {
            $query->where('commodity_id', $commodityId);
        }

        if ($kecamatan !== '' && $kecamatan !== 'ALL') {
            $query->where('kecamatan', $kecamatan);
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('desa', 'like', "%{$search}%")
                    ->orWhere('kecamatan', 'like', "%{$search}%");
            });
        }

        if ($mode === 'drought') {
            $query->where('drought_area_ha', '>', 0)->orderByDesc('drought_area_ha');
        } elseif ($mode === 'puso') {
            $query->where('puso_area_ha', '>', 0)->orderByDesc('puso_area_ha');
        } else {
            $query->orderBy('expected_harvest_date');
        }

        $rawReports = $query
            ->orderBy('kecamatan')
            ->orderBy('desa')
            ->get();

        $computePhase = function (?CarbonInterface $expectedHarvest) use ($refDate): array {
            $daysLeft = $expectedHarvest
                ? (int) $refDate->diffInDays($expectedHarvest, false)
                : null;
            $phaseKey = 'belum_tanam';
            $statusLabel = 'Belum Tanam';
            if ($daysLeft !== null) {
                if ($daysLeft < -21) {
                    $phaseKey = 'pasca_panen';
                    $statusLabel = 'Pasca Panen';
                } elseif ($daysLeft <= 0) {
                    $phaseKey = 'panen_raya';
                    $statusLabel = 'Panen Raya';
                } elseif ($daysLeft <= 14) {
                    $phaseKey = 'siap_panen';
                    $statusLabel = 'Siap Panen';
                } elseif ($daysLeft <= 30) {
                    $phaseKey = 'menjelang_panen';
                    $statusLabel = 'Menjelang Panen';
                } elseif ($daysLeft <= 60) {
                    $phaseKey = 'generatif';
                    $statusLabel = 'Generatif';
                } else {
                    $phaseKey = 'vegetatif';
                    $statusLabel = 'Vegetatif';
                }
            }

            return [$daysLeft, $statusLabel, $phaseKey];
        };

        $directory = IndramayuVillageGeoService::getDirectory();

        if ($level === 'kecamatan') {
            $grouped = $rawReports->groupBy('kecamatan');
            $rows = collect();

            foreach ($grouped as $kecName => $group) {
                $nearest = $group->sortBy('expected_harvest_date')->first();
                [$daysLeft, $statusLabel, $phaseKey] = $computePhase($nearest?->expected_harvest_date);

                $rows->push([
                    'scope_level' => 'kecamatan',
                    'kecamatan' => (string) $kecName,
                    'desa' => null,
                    'commodity_name' => $group->pluck('commodity.name')->filter()->unique()->take(2)->implode(', ') ?: 'Padi',
                    'season_type' => $nearest?->season_type ?? ($season === 'ALL' ? 'MT1' : $season),
                    'season_year' => $nearest?->season_year ?? $year,
                    'planting_date' => $group->min('planting_date')?->format('d M Y') ?? '-',
                    'expected_harvest_date' => $nearest?->expected_harvest_date?->format('d M Y') ?? '-',
                    'days_left' => $daysLeft,
                    'phase_key' => $phaseKey,
                    'status_label' => $statusLabel,
                    'planting_area_ha' => round((float) $group->sum('planting_area_ha'), 2),
                    'drought_area_ha' => round((float) $group->sum('drought_area_ha'), 2),
                    'puso_area_ha' => round((float) $group->sum('puso_area_ha'), 2),
                    'notes' => $group->count().' laporan desa/kecamatan',
                ]);
            }

            if ($mode === 'harvest' && ($phaseFilter === 'belum_tanam' || $phaseFilter === 'all')) {
                foreach ($directory['kecamatanList'] as $kecName) {
                    if ($kecamatan !== '' && $kecamatan !== 'ALL' && $kecName !== $kecamatan) {
                        continue;
                    }
                    if ($grouped->has($kecName)) {
                        continue;
                    }
                    if ($search !== '' && stripos($kecName, $search) === false) {
                        continue;
                    }
                    if ($phaseFilter === 'belum_tanam') {
                        $rows->push([
                            'scope_level' => 'kecamatan',
                            'kecamatan' => $kecName,
                            'desa' => null,
                            'commodity_name' => '-',
                            'season_type' => $season === 'ALL' ? 'MT1' : $season,
                            'season_year' => $year,
                            'planting_date' => '-',
                            'expected_harvest_date' => '-',
                            'days_left' => null,
                            'phase_key' => 'belum_tanam',
                            'status_label' => 'Belum Tanam',
                            'planting_area_ha' => 0.0,
                            'drought_area_ha' => 0.0,
                            'puso_area_ha' => 0.0,
                            'notes' => 'Belum ada laporan tanam',
                        ]);
                    }
                }
            }

            if ($mode === 'harvest' && $phaseFilter !== 'all') {
                $rows = $rows->filter(fn (array $r) => $r['phase_key'] === $phaseFilter)->values();
            }

            if ($mode === 'drought') {
                $rows = $rows->sortByDesc('drought_area_ha')->values();
            } elseif ($mode === 'puso') {
                $rows = $rows->sortByDesc('puso_area_ha')->values();
            }
        } else {
            if ($mode === 'harvest' && $phaseFilter === 'belum_tanam') {
                $plantedKeys = [];
                $kecDirectKeys = [];
                foreach ($rawReports as $r) {
                    if ($r->scope_level === 'kecamatan' || ! $r->desa) {
                        $kecDirectKeys[$r->kecamatan] = true;
                    } else {
                        $plantedKeys[$r->kecamatan.'|'.$r->desa] = true;
                    }
                }
                $rows = collect();
                foreach ($directory['villagesByKecamatan'] as $kecName => $villages) {
                    if ($kecamatan !== '' && $kecamatan !== 'ALL' && $kecName !== $kecamatan) {
                        continue;
                    }
                    if (isset($kecDirectKeys[$kecName])) {
                        continue;
                    }
                    foreach ($villages as $v) {
                        $key = $kecName.'|'.$v['desa'];
                        if (isset($plantedKeys[$key])) {
                            continue;
                        }
                        if ($search !== '' && stripos($v['desa'], $search) === false && stripos($kecName, $search) === false) {
                            continue;
                        }
                        $rows->push([
                            'scope_level' => 'desa',
                            'kecamatan' => $kecName,
                            'desa' => $v['desa'],
                            'commodity_name' => '-',
                            'season_type' => $season === 'ALL' ? 'MT1' : $season,
                            'season_year' => $year,
                            'planting_date' => '-',
                            'expected_harvest_date' => '-',
                            'days_left' => null,
                            'phase_key' => 'belum_tanam',
                            'status_label' => 'Belum Tanam',
                            'planting_area_ha' => 0.0,
                            'drought_area_ha' => 0.0,
                            'puso_area_ha' => 0.0,
                            'notes' => 'Belum ada laporan tanam (Bera)',
                        ]);
                    }
                }
            } else {
                $rows = $rawReports->map(function (VillageCropReport $r) use ($computePhase) {
                    [$daysLeft, $statusLabel, $phaseKey] = $computePhase($r->expected_harvest_date);

                    return [
                        'scope_level' => $r->scope_level ?: ($r->desa ? 'desa' : 'kecamatan'),
                        'kecamatan' => $r->kecamatan,
                        'desa' => $r->desa,
                        'commodity_name' => $r->commodity?->name ?? 'Padi',
                        'season_type' => $r->season_type,
                        'season_year' => $r->season_year,
                        'planting_date' => $r->planting_date?->format('d M Y') ?? '-',
                        'expected_harvest_date' => $r->expected_harvest_date?->format('d M Y') ?? '-',
                        'days_left' => $daysLeft,
                        'phase_key' => $phaseKey,
                        'status_label' => $statusLabel,
                        'planting_area_ha' => round($r->planting_area_ha, 2),
                        'drought_area_ha' => round($r->drought_area_ha, 2),
                        'puso_area_ha' => round($r->puso_area_ha, 2),
                        'notes' => $r->notes,
                    ];
                });

                if ($mode === 'harvest' && $phaseFilter !== 'all') {
                    $rows = $rows->filter(fn (array $r) => $r['phase_key'] === $phaseFilter)->values();
                }
            }
        }

        $selectedCommodity = $commodityId
            ? CropCommodity::find($commodityId)?->name
            : 'Semua Komoditas';

        $totals = [
            'count' => $rows->count(),
            'planting_ha' => round((float) $rows->sum('planting_area_ha'), 2),
            'drought_ha' => round((float) $rows->sum('drought_area_ha'), 2),
            'puso_ha' => round((float) $rows->sum('puso_area_ha'), 2),
            'ready_ha' => round(
                (float) $rows
                    ->filter(fn (array $item) => $item['days_left'] !== null && $item['days_left'] <= 14 && $item['days_left'] >= -21)
                    ->sum('planting_area_ha'),
                2,
            ),
        ];

        $modeLabel = match ($mode) {
            'drought' => 'Sebaran Kekeringan',
            'puso' => 'Sebaran Puso',
            default => 'Fase Tanam & Perkiraan Panen',
        };

        $phaseLabel = match ($phaseFilter) {
            'belum_tanam' => 'Belum Tanam',
            'vegetatif' => 'Vegetatif',
            'generatif' => 'Generatif',
            'menjelang_panen' => 'Menjelang Panen',
            'siap_panen' => 'Siap Panen',
            'panen_raya' => 'Panen Raya',
            'pasca_panen' => 'Pasca Panen',
            default => 'Semua Fase',
        };

        @ini_set('memory_limit', '256M');

        $logoPath = SiteSetting::getLogoFilesystemPath();
        $logoDataUri = is_file($logoPath)
            ? 'data:image/png;base64,'.base64_encode((string) file_get_contents($logoPath))
            : null;

        $pdf = Pdf::loadView('reports.peta-tanam-pdf', [
            'rows' => $rows,
            'totals' => $totals,
            'logoDataUri' => $logoDataUri,
            'meta' => [
                'year' => $year,
                'season' => $season === 'ALL' ? 'Semua Musim' : $season,
                'commodity' => $selectedCommodity ?? 'Semua Komoditas',
                'kecamatan' => ($kecamatan !== '' && $kecamatan !== 'ALL') ? "Kec. {$kecamatan}" : 'Semua Kecamatan (31)',
                'mode' => $modeLabel,
                'level' => $level === 'kecamatan' ? 'Rekap Level Kecamatan' : 'Level Desa',
                'phase' => $phaseLabel,
                'ref_date' => $refDate->translatedFormat('d F Y'),
                'printed_at' => now()->translatedFormat('d F Y H:i').' WIB',
                'search' => $search,
            ],
        ])->setPaper('a4', 'portrait');

        $filename = sprintf(
            'laporan-sebaran-tanam-indramayu-%d-%s.pdf',
            $year,
            strtolower($season),
        );

        return $pdf->stream($filename);
    }
}
