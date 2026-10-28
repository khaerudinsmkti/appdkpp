<?php

namespace Database\Factories;

use App\Models\SpatialMap;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SpatialMap>
 */
class SpatialMapFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $type = fake()->randomElement([SpatialMap::TYPE_LP2B, SpatialMap::TYPE_LSD]);
        $year = fake()->numberBetween(2024, 2026);
        $kecamatan = fake()->randomElement([
            'HAURGEULIS',
            'INDRAMAYU',
            'LOSARANG',
            'SINDANG',
            'JATIBARANG',
            'ANJATAN',
        ]);

        return [
            'type' => $type,
            'year' => $year,
            'kecamatan' => $kecamatan,
            'name' => "Peta {$type} Kec. {$kecamatan} Tahun {$year}",
            'description' => fake()->sentence(),
            'file_path' => 'spatial-maps/'.strtolower($type).'_'.strtolower($kecamatan)."_{$year}.geojson",
            'original_filename' => strtolower($type).'_'.strtolower($kecamatan)."_{$year}.geojson",
            'feature_count' => fake()->numberBetween(5, 50),
            'total_area_ha' => fake()->randomFloat(2, 100, 5000),
            'bbox' => [107.88, -6.65, 108.53, -6.20],
            'is_active' => true,
            'uploaded_by' => null,
        ];
    }

    public function lp2b(): static
    {
        return $this->state(fn (array $attributes) => [
            'type' => SpatialMap::TYPE_LP2B,
        ]);
    }

    public function lsd(): static
    {
        return $this->state(fn (array $attributes) => [
            'type' => SpatialMap::TYPE_LSD,
        ]);
    }
}
