<?php

namespace Database\Seeders;

use App\Services\GeoJsonSpatialService;
use Illuminate\Database\Seeder;

class SpatialMapSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(GeoJsonSpatialService $spatialService): void
    {
        $spatialService->ensureDefaultMapsExist();
    }
}
