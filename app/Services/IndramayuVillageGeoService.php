<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;

class IndramayuVillageGeoService
{
    /**
     * Returns all villages from public/peta/indramayu_desa.json grouped and flat.
     *
     * @return array{
     *   kecamatanList: array<int, string>,
     *   villagesByKecamatan: array<string, array<int, array{desa: string, luas_ha: float}>>,
     *   totalVillages: int
     * }
     */
    public static function getDirectory(): array
    {
        return Cache::remember('indramayu_desa_directory_v1', 3600, function () {
            $path = public_path('peta/indramayu_desa.json');
            if (! is_file($path)) {
                return [
                    'kecamatanList' => [],
                    'villagesByKecamatan' => [],
                    'totalVillages' => 0,
                ];
            }

            $decoded = json_decode((string) file_get_contents($path), true);
            $features = $decoded['features'] ?? [];

            $byKec = [];
            $seen = [];

            foreach ($features as $feature) {
                $props = $feature['properties'] ?? [];
                $kec = strtoupper(trim((string) ($props['KECAMATAN'] ?? '')));
                $desa = strtoupper(trim((string) ($props['DESA'] ?? '')));
                $luas = (float) ($props['Luas_Ha'] ?? 0);

                if ($kec === '' || $desa === '') {
                    continue;
                }

                $key = $kec.'|'.$desa;
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;

                $byKec[$kec][] = [
                    'desa' => $desa,
                    'luas_ha' => round($luas, 2),
                ];
            }

            ksort($byKec);
            foreach ($byKec as $kec => $list) {
                usort($list, fn (array $a, array $b) => strcmp($a['desa'], $b['desa']));
                $byKec[$kec] = $list;
            }

            return [
                'kecamatanList' => array_keys($byKec),
                'villagesByKecamatan' => $byKec,
                'totalVillages' => count($seen),
            ];
        });
    }
}
