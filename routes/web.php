<?php

use App\Http\Controllers\Admin\SpatialMapController;
use App\Http\Controllers\PublicMapController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PublicMapController::class, 'index'])->name('home');

Route::get('/peta/{filename}', [PublicMapController::class, 'baseMap'])
    ->where('filename', 'indramayu_kecamatan\.json|indramayu_desa\.json')
    ->name('peta.base-map');

Route::get('/peta/layers/{spatialMap}/geojson', [PublicMapController::class, 'layerGeoJson'])
    ->name('peta.layer-geojson');

Route::get('/peta/combined/{type}/{year}/geojson', [PublicMapController::class, 'combinedGeoJson'])
    ->whereIn('type', ['LP2B', 'LSD', 'lp2b', 'lsd'])
    ->whereNumber('year')
    ->name('peta.combined-geojson');

Route::post('/peta/check-coordinate', [PublicMapController::class, 'checkCoordinate'])
    ->name('peta.check-coordinate');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');

    Route::get('admin/peta', [SpatialMapController::class, 'index'])->name('spatial-maps.index');
    Route::post('admin/peta', [SpatialMapController::class, 'store'])->name('spatial-maps.store');
    Route::match(['get', 'post'], 'admin/peta/upload-chunk', [SpatialMapController::class, 'uploadChunk'])->name('spatial-maps.upload-chunk');
    Route::post('admin/peta/convert-kmz', [SpatialMapController::class, 'convertKmz'])->name('spatial-maps.convert-kmz');
    Route::get('admin/peta/{spatialMap}/download', [SpatialMapController::class, 'downloadOriginal'])->name('spatial-maps.download');
    Route::patch('admin/peta/{spatialMap}/toggle', [SpatialMapController::class, 'toggleActive'])->name('spatial-maps.toggle');
    Route::delete('admin/peta/{spatialMap}', [SpatialMapController::class, 'destroy'])->name('spatial-maps.destroy');
});

require __DIR__.'/settings.php';
