<?php

use App\Models\SpatialMap;
use App\Models\User;
use App\Services\GeoJsonSpatialService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('public gis dashboard renders with per-kecamatan spatial maps data', function () {
    Storage::fake('public');

    $response = $this->get(route('home'));

    $response->assertOk();
    expect(SpatialMap::query()->count())->toBeGreaterThan(0);
});

test('base map endpoints serve indramayu kecamatan and desa geojson', function () {
    $kecamatanResponse = $this->get('/peta/indramayu_kecamatan.json');
    $kecamatanResponse->assertOk();

    $desaResponse = $this->get('/peta/indramayu_desa.json');
    $desaResponse->assertOk();
});

test('combined geojson endpoint merges active kecamatan maps for a year', function () {
    Storage::fake('public');

    $kec1Geo = [
        'type' => 'FeatureCollection',
        'features' => [
            [
                'type' => 'Feature',
                'properties' => ['DESA' => 'HAURKOLOT', 'KECAMATAN' => 'HAURGEULIS'],
                'geometry' => [
                    'type' => 'Polygon',
                    'coordinates' => [[[107.90, -6.55], [107.95, -6.55], [107.95, -6.45], [107.90, -6.45], [107.90, -6.55]]],
                ],
            ],
        ],
    ];

    $kec2Geo = [
        'type' => 'FeatureCollection',
        'features' => [
            [
                'type' => 'Feature',
                'properties' => ['DESA' => 'SINDANG', 'KECAMATAN' => 'SINDANG'],
                'geometry' => [
                    'type' => 'Polygon',
                    'coordinates' => [[[108.30, -6.35], [108.35, -6.35], [108.35, -6.30], [108.30, -6.30], [108.30, -6.35]]],
                ],
            ],
        ],
    ];

    Storage::disk('public')->put('spatial-maps/lp2b_haurgeulis_2027.geojson', json_encode($kec1Geo));
    Storage::disk('public')->put('spatial-maps/lp2b_sindang_2027.geojson', json_encode($kec2Geo));

    SpatialMap::factory()->lp2b()->create([
        'year' => 2027,
        'kecamatan' => 'HAURGEULIS',
        'file_path' => 'spatial-maps/lp2b_haurgeulis_2027.geojson',
        'is_active' => true,
    ]);

    SpatialMap::factory()->lp2b()->create([
        'year' => 2027,
        'kecamatan' => 'SINDANG',
        'file_path' => 'spatial-maps/lp2b_sindang_2027.geojson',
        'is_active' => true,
    ]);

    $allResponse = $this->getJson(route('peta.combined-geojson', ['type' => 'LP2B', 'year' => 2027]));
    $allResponse->assertOk()
        ->assertJsonCount(2, 'features');

    $filteredResponse = $this->getJson(route('peta.combined-geojson', [
        'type' => 'LP2B',
        'year' => 2027,
        'kecamatan' => 'HAURGEULIS',
    ]));
    $filteredResponse->assertOk()
        ->assertJsonCount(1, 'features');

    $lsdResponse = $this->getJson(route('peta.combined-geojson', ['type' => 'LSD', 'year' => 2027]));
    $lsdResponse->assertOk()
        ->assertJsonStructure(['type', 'features']);
});

test('coordinate check endpoint identifies whether point is inside per-kecamatan lp2b and lsd polygons', function () {
    Storage::fake('public');

    $samplePolygon = [
        'type' => 'FeatureCollection',
        'features' => [
            [
                'type' => 'Feature',
                'properties' => [
                    'DESA' => 'HAURKOLOT',
                    'KECAMATAN' => 'HAURGEULIS',
                    'Luas_Ha' => 120.5,
                ],
                'geometry' => [
                    'type' => 'Polygon',
                    'coordinates' => [
                        [
                            [107.90, -6.55],
                            [107.95, -6.55],
                            [107.95, -6.45],
                            [107.90, -6.45],
                            [107.90, -6.55],
                        ],
                    ],
                ],
            ],
        ],
    ];

    Storage::disk('public')->put('spatial-maps/test_lp2b_haurgeulis_2026.geojson', json_encode($samplePolygon));

    SpatialMap::factory()->lp2b()->create([
        'year' => 2026,
        'kecamatan' => 'HAURGEULIS',
        'name' => 'Peta Uji LP2B Kec. Haurgeulis 2026',
        'file_path' => 'spatial-maps/test_lp2b_haurgeulis_2026.geojson',
        'is_active' => true,
    ]);

    $insideResponse = $this->postJson(route('peta.check-coordinate'), [
        'latitude' => -6.50,
        'longitude' => 107.92,
        'year' => 2026,
    ]);

    $insideResponse->assertOk()
        ->assertJsonPath('lp2b.inside', true)
        ->assertJsonPath('lp2b.kecamatan', 'HAURGEULIS')
        ->assertJsonPath('lsd.inside', false);

    $outsideResponse = $this->postJson(route('peta.check-coordinate'), [
        'latitude' => -6.10,
        'longitude' => 106.80,
        'year' => 2026,
    ]);

    $outsideResponse->assertOk()
        ->assertJsonPath('lp2b.inside', false);
});

test('coordinate check endpoint validates latitude and longitude bounds', function () {
    $response = $this->postJson(route('peta.check-coordinate'), [
        'latitude' => 125.0,
        'longitude' => 108.32,
    ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors(['latitude']);
});

test('guests cannot access admin spatial map management', function () {
    $this->get(route('spatial-maps.index'))
        ->assertRedirect(route('login'));
});

test('authenticated admin can upload per-kecamatan geojson maps and replace old version in same kecamatan and year', function () {
    Storage::fake('public');

    $user = User::factory()->create();
    $this->actingAs($user);

    $this->get(route('spatial-maps.index'))
        ->assertOk();

    $validGeoJson = json_encode([
        'type' => 'FeatureCollection',
        'features' => [
            [
                'type' => 'Feature',
                'properties' => [
                    'DESA' => 'SINDANG',
                    'Luas_Ha' => 245.75,
                ],
                'geometry' => [
                    'type' => 'Polygon',
                    'coordinates' => [
                        [
                            [108.30, -6.35],
                            [108.35, -6.35],
                            [108.35, -6.30],
                            [108.30, -6.30],
                            [108.30, -6.35],
                        ],
                    ],
                ],
            ],
        ],
    ]);

    $oldMap = SpatialMap::factory()->lsd()->create([
        'year' => 2027,
        'kecamatan' => 'SINDANG',
        'is_active' => true,
    ]);

    $file = UploadedFile::fake()->createWithContent('lsd_sindang_2027.geojson', (string) $validGeoJson);

    $storeResponse = $this->post(route('spatial-maps.store'), [
        'type' => 'LSD',
        'year' => 2027,
        'kecamatan' => 'SINDANG',
        'name' => 'Peta LSD Kec. SINDANG Tahun 2027',
        'description' => 'Pemutakhiran LSD Kec. Sindang Tahun 2027',
        'is_active' => true,
        'replace_existing' => true,
        'geojson_file' => $file,
    ]);

    $storeResponse->assertRedirect(route('spatial-maps.index', ['type' => 'LSD']));

    // Old map for same kecamatan and year should be automatically deactivated
    expect($oldMap->fresh()?->is_active)->toBeFalse();

    $createdMap = SpatialMap::query()
        ->where('year', 2027)
        ->where('type', 'LSD')
        ->where('kecamatan', 'SINDANG')
        ->where('is_active', true)
        ->first();

    expect($createdMap)->not->toBeNull()
        ->and($createdMap->kecamatan)->toBe('SINDANG')
        ->and($createdMap->feature_count)->toBe(1)
        ->and($createdMap->total_area_ha)->toBe(245.75)
        ->and($createdMap->is_active)->toBeTrue();

    Storage::disk('public')->assertExists($createdMap->file_path);

    // Toggle active status
    $this->patch(route('spatial-maps.toggle', $createdMap))
        ->assertRedirect();

    expect($createdMap->fresh()?->is_active)->toBeFalse();

    // Delete map
    $this->delete(route('spatial-maps.destroy', $createdMap))
        ->assertRedirect();

    expect(SpatialMap::query()->find($createdMap->id))->toBeNull();
});

test('authenticated admin can convert and upload kmz files for both lp2b and lsd', function () {
    Storage::fake('public');

    $user = User::factory()->create();
    $this->actingAs($user);

    $sampleKml = <<<'KML'
<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>LSD_HAURGEULIS</name>
    <Folder>
      <name>Kecamatan Haurgeulis</name>
      <Placemark>
        <name>Blok Sawah 01</name>
        <ExtendedData>
          <SchemaData schemaUrl="#LSD_Schema">
            <SimpleData name="WADMKD">HAURKOLOT</SimpleData>
            <SimpleData name="WADMKC">HAURGEULIS</SimpleData>
            <SimpleData name="Luas_Ha">142.85</SimpleData>
          </SchemaData>
        </ExtendedData>
        <Polygon>
          <outerBoundaryIs>
            <LinearRing>
              <coordinates>
                107.900000,-6.550000,0 107.950000,-6.550000,0 107.950000,-6.450000,0 107.900000,-6.450000,0 107.900000,-6.550000,0
              </coordinates>
            </LinearRing>
          </outerBoundaryIs>
        </Polygon>
      </Placemark>
    </Folder>
  </Document>
</kml>
KML;

    // Build a real KMZ (ZIP archive containing doc.kml)
    $tempKmzPath = storage_path('app/private/test_sample_lsd.kmz');
    if (! is_dir(dirname($tempKmzPath))) {
        mkdir(dirname($tempKmzPath), 0755, true);
    }

    $zip = new ZipArchive;
    $zip->open($tempKmzPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
    $zip->addFromString('doc.kml', $sampleKml);
    $zip->close();

    $kmzBinary = (string) file_get_contents($tempKmzPath);
    @unlink($tempKmzPath);

    // 1. Test instant KMZ -> GeoJSON conversion endpoint
    $previewFile = UploadedFile::fake()->createWithContent('lsd_haurgeulis_2028.kmz', $kmzBinary);
    $convertResponse = $this->postJson(route('spatial-maps.convert-kmz'), [
        'spatial_file' => $previewFile,
        'kecamatan' => 'HAURGEULIS',
    ]);

    $convertResponse->assertOk()
        ->assertJsonPath('source_format', 'KMZ')
        ->assertJsonPath('feature_count', 1)
        ->assertJsonPath('total_area_ha', 142.85)
        ->assertJsonPath('geojson.type', 'FeatureCollection')
        ->assertJsonPath('geojson.features.0.properties.DESA', 'HAURKOLOT')
        ->assertJsonPath('geojson.features.0.properties.KECAMATAN', 'HAURGEULIS');

    // 2. Test uploading KMZ directly to store endpoint for LP2B
    $uploadKmzFile = UploadedFile::fake()->createWithContent('lp2b_haurgeulis_2028.kmz', $kmzBinary);
    $storeResponse = $this->post(route('spatial-maps.store'), [
        'type' => 'LP2B',
        'year' => 2028,
        'kecamatan' => 'HAURGEULIS',
        'name' => 'Peta LP2B Kec. HAURGEULIS Tahun 2028 (Dari KMZ)',
        'description' => 'Konversi otomatis dari file KMZ',
        'is_active' => true,
        'replace_existing' => true,
        'geojson_file' => $uploadKmzFile,
    ]);

    $storeResponse->assertRedirect(route('spatial-maps.index', ['type' => 'LP2B']));

    $storedMap = SpatialMap::query()
        ->where('type', 'LP2B')
        ->where('year', 2028)
        ->where('kecamatan', 'HAURGEULIS')
        ->first();

    expect($storedMap)->not->toBeNull()
        ->and($storedMap->original_filename)->toBe('lp2b_haurgeulis_2028.kmz')
        ->and($storedMap->feature_count)->toBe(1)
        ->and($storedMap->total_area_ha)->toBe(142.85)
        ->and(str_ends_with($storedMap->file_path, '.kmz'))->toBeTrue();

    Storage::disk('public')->assertExists($storedMap->file_path);

    // Verify downloading original file returns the exact original file
    $downloadResponse = $this->get(route('spatial-maps.download', $storedMap));
    $downloadResponse->assertOk()
        ->assertHeader('content-disposition', 'attachment; filename=lp2b_haurgeulis_2028.kmz');

    // Verify coordinate check works against the KMZ-converted polygon
    $checkResponse = $this->postJson(route('peta.check-coordinate'), [
        'latitude' => -6.50,
        'longitude' => 107.92,
        'year' => 2028,
    ]);

    $checkResponse->assertOk()
        ->assertJsonPath('lp2b.inside', true)
        ->assertJsonPath('lp2b.kecamatan', 'HAURGEULIS');

    // 3. Test dual-folder KMZ (Wilayah Administrasi + Lahan Sawah Dilindungi) & geojson_payload store flow
    $dualFolderKml = <<<'KML'
<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>LSD_Kecamatan_Arahan</name>
    <Folder>
      <name>Arahan</name>
      <Placemark>
        <name>Arahan Kidul</name>
        <ExtendedData>
          <SchemaData schemaUrl="#S_Arahan_Admin">
            <SimpleData name="WADMKD">Arahan Kidul</SimpleData>
            <SimpleData name="WADMKC">Arahan</SimpleData>
            <SimpleData name="REMARK">Wilayah Administrasi Kelurahan/Desa</SimpleData>
            <SimpleData name="LUASWH">0</SimpleData>
          </SchemaData>
        </ExtendedData>
        <MultiGeometry>
          <Polygon>
            <outerBoundaryIs>
              <LinearRing>
                <coordinates>
                  108.250000,-6.420000,0 108.310000,-6.420000,0 108.310000,-6.360000,0 108.250000,-6.360000,0 108.250000,-6.420000,0
                </coordinates>
              </LinearRing>
            </outerBoundaryIs>
          </Polygon>
        </MultiGeometry>
      </Placemark>
    </Folder>
    <Folder>
      <name>Arahan</name>
      <Placemark>
        <ExtendedData>
          <SchemaData schemaUrl="#S_Arahan_IS">
            <SimpleData name="Id">0</SimpleData>
            <SimpleData name="Keterangan">Lahan Sawah Dilindungi</SimpleData>
          </SchemaData>
        </ExtendedData>
        <MultiGeometry>
          <Polygon>
            <outerBoundaryIs>
              <LinearRing>
                <coordinates>
                  108.270000,-6.400000,0 108.290000,-6.400000,0 108.290000,-6.380000,0 108.270000,-6.380000,0 108.270000,-6.400000,0
                </coordinates>
              </LinearRing>
            </outerBoundaryIs>
          </Polygon>
        </MultiGeometry>
      </Placemark>
    </Folder>
  </Document>
</kml>
KML;

    $service = app(GeoJsonSpatialService::class);
    $convertedDual = $service->convertKmlToGeoJson($dualFolderKml, 'ARAHAN');

    expect($convertedDual['features'])->toHaveCount(1)
        ->and($convertedDual['features'][0]['properties']['DESA'])->toBe('Arahan Kidul')
        ->and($convertedDual['features'][0]['properties']['KECAMATAN'])->toBe('ARAHAN');

    $payloadResponse = $this->post(route('spatial-maps.store'), [
        'type' => 'LSD',
        'year' => 2026,
        'kecamatan' => 'ARAHAN',
        'name' => 'Peta LSD Kec. ARAHAN Tahun 2026',
        'description' => 'Upload via browser-converted KMZ payload',
        'is_active' => true,
        'replace_existing' => true,
        'geojson_payload' => (string) json_encode($convertedDual),
        'original_filename' => 'LSD_Kecamatan_Arahan.kmz',
        'source_format' => 'KMZ',
    ]);

    $payloadResponse->assertRedirect(route('spatial-maps.index', ['type' => 'LSD']));

    $arahanMap = SpatialMap::query()
        ->where('type', 'LSD')
        ->where('year', 2026)
        ->where('kecamatan', 'ARAHAN')
        ->first();

    expect($arahanMap)->not->toBeNull()
        ->and($arahanMap->original_filename)->toBe('LSD_Kecamatan_Arahan.kmz')
        ->and($arahanMap->feature_count)->toBe(1)
        ->and($arahanMap->total_area_ha)->toBeGreaterThan(400);

    // 4. Test GET chunked upload + finalize flow (bypasses PHP POST temporary file buffering)
    $deflatedBytes = (string) gzdeflate((string) json_encode($convertedDual));
    $urlSafeBase64 = strtr(base64_encode($deflatedBytes), '+/', '-_');
    $chunks = str_split($urlSafeBase64, 100);
    $uploadId = 'kmz_test_chunked_arahan_2029';

    foreach ($chunks as $idx => $chunkStr) {
        $chunkRes = $this->getJson(route('spatial-maps.upload-chunk', [
            'upload_id' => $uploadId,
            'chunk_index' => $idx,
            'chunk_data' => $chunkStr,
        ]));
        $chunkRes->assertOk()->assertJsonPath('ok', true);
    }

    $finalizeRes = $this->getJson(route('spatial-maps.upload-chunk', [
        'finalize' => '1',
        'upload_id' => $uploadId,
        'type' => 'LSD',
        'year' => 2029,
        'kecamatan' => 'ARAHAN',
        'name' => 'Peta LSD Kec. ARAHAN Tahun 2029 (Chunked GET)',
        'description' => 'Unggah via potongan GET tanpa POST temp file',
        'is_active' => '1',
        'replace_existing' => '1',
        'original_filename' => 'LSD_Kecamatan_Arahan.kmz',
        'source_format' => 'KMZ',
        'payload_encoding' => 'deflate-b64',
    ]));

    $finalizeRes->assertOk()->assertJsonPath('ok', true);

    $chunkedMap = SpatialMap::query()
        ->where('type', 'LSD')
        ->where('year', 2029)
        ->where('kecamatan', 'ARAHAN')
        ->first();

    expect($chunkedMap)->not->toBeNull()
        ->and($chunkedMap->original_filename)->toBe('LSD_Kecamatan_Arahan.kmz')
        ->and($chunkedMap->feature_count)->toBe(1);
});
