<?php

namespace Database\Seeders;

use App\Models\CropCommodity;
use App\Models\VillageCropReport;
use App\Services\IndramayuVillageGeoService;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class CropMonitoringSeeder extends Seeder
{
    public function run(): void
    {
        $commoditiesData = [
            [
                'name' => 'Padi Inpari 32 / Ciherang',
                'slug' => 'padi-inpari-32',
                'harvest_days' => 115,
                'default_productivity_ton_ha' => 6.80,
                'is_active' => true,
            ],
            [
                'name' => 'Padi Genjah (Cakrabuana / M70D)',
                'slug' => 'padi-genjah',
                'harvest_days' => 90,
                'default_productivity_ton_ha' => 6.20,
                'is_active' => true,
            ],
            [
                'name' => 'Jagung Hibrida',
                'slug' => 'jagung-hibrida',
                'harvest_days' => 100,
                'default_productivity_ton_ha' => 5.50,
                'is_active' => true,
            ],
            [
                'name' => 'Kedelai',
                'slug' => 'kedelai',
                'harvest_days' => 85,
                'default_productivity_ton_ha' => 1.80,
                'is_active' => true,
            ],
            [
                'name' => 'Bawang Merah / Hortikultura',
                'slug' => 'bawang-merah',
                'harvest_days' => 65,
                'default_productivity_ton_ha' => 9.50,
                'is_active' => true,
            ],
        ];

        $commodities = [];
        foreach ($commoditiesData as $item) {
            $commodities[$item['slug']] = CropCommodity::updateOrCreate(
                ['slug' => $item['slug']],
                $item,
            );
        }

        // Only seed initial sample village reports if table is empty
        if (VillageCropReport::count() > 0) {
            return;
        }

        $directory = IndramayuVillageGeoService::getDirectory();
        $today = Carbon::today();
        $year = (int) $today->year;

        // Deterministic staggered days-to-harvest offsets so the map displays a rich, realistic
        // gradient from baru tanam (vegetatif) -> generatif -> menjelang panen -> siap panen -> panen raya
        $offsetsToHarvest = [
            -6, -2, 3, 8, 12, 18, 25, 35, 48, 62, 78, 92,
        ];

        $padiMain = $commodities['padi-inpari-32'];
        $padiGenjah = $commodities['padi-genjah'];
        $jagung = $commodities['jagung-hibrida'];

        $idx = 0;
        $rows = [];
        $now = now();

        foreach ($directory['villagesByKecamatan'] as $kecamatan => $villages) {
            foreach ($villages as $vIndex => $village) {
                $idx++;
                // Seed ~75% of villages so some villages remain "Belum Tanam / Bera" for visual contrast
                if ($idx % 4 === 0) {
                    continue;
                }

                $commodity = match ($idx % 9) {
                    0 => $jagung,
                    3, 6 => $padiGenjah,
                    default => $padiMain,
                };

                $daysToHarvest = $offsetsToHarvest[($idx + $vIndex) % count($offsetsToHarvest)];
                $expectedHarvest = $today->copy()->addDays($daysToHarvest);
                $plantingDate = $expectedHarvest->copy()->subDays($commodity->harvest_days);

                $baseLuas = max(45.0, min(420.0, ($village['luas_ha'] ?: 200.0) * 0.52));
                $plantingArea = round($baseLuas, 2);

                // Realistic drought & puso distribution in ~22% and ~10% of planted villages
                $droughtArea = 0.0;
                $pusoArea = 0.0;
                $droughtSeverity = 'none';
                $notes = 'Pertumbuhan tanaman terpantau normal oleh PPL kecamatan.';

                if ($idx % 11 === 0) {
                    $droughtArea = round($plantingArea * 0.28, 2);
                    $pusoArea = round($plantingArea * 0.09, 2);
                    $droughtSeverity = 'berat';
                    $notes = 'Terdampak kekurangan pasokan air irigasi hilir; perlu pompanisasi darurat.';
                } elseif ($idx % 7 === 0) {
                    $droughtArea = round($plantingArea * 0.16, 2);
                    $pusoArea = round($plantingArea * 0.03, 2);
                    $droughtSeverity = 'sedang';
                    $notes = 'Sebagian petak sawah mengalami kekeringan tingkat sedang.';
                } elseif ($idx % 5 === 0) {
                    $droughtArea = round($plantingArea * 0.08, 2);
                    $droughtSeverity = 'ringan';
                    $notes = 'Gejala kekeringan ringan pada lahan tadah hujan, masih terkendali.';
                }

                $rows[] = [
                    'kecamatan' => $kecamatan,
                    'desa' => $village['desa'],
                    'commodity_id' => $commodity->id,
                    'season_year' => $year,
                    'season_type' => 'MT1',
                    'planting_date' => $plantingDate->toDateString(),
                    'expected_harvest_date' => $expectedHarvest->toDateString(),
                    'planting_area_ha' => $plantingArea,
                    'drought_area_ha' => $droughtArea,
                    'puso_area_ha' => $pusoArea,
                    'drought_severity' => $droughtSeverity,
                    'notes' => $notes,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        foreach (array_chunk($rows, 100) as $chunk) {
            VillageCropReport::insert($chunk);
        }
    }
}
