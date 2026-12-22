<?php

use App\Http\Controllers\Admin\AccessMatrixController;
use App\Http\Controllers\Admin\KeswanController as AdminKeswanController;
use App\Http\Controllers\Admin\SpatialMapController;
use App\Http\Controllers\PublicKeswanController;
use App\Http\Controllers\PublicMapController;
use App\Http\Controllers\PublicPortalController;
use Illuminate\Support\Facades\Route;

Route::get('/', [PublicPortalController::class, 'index'])->name('home');
Route::get('/peta-lp2b', [PublicMapController::class, 'index'])->name('peta.index');

Route::get('/cek-keswan', [PublicKeswanController::class, 'index'])->name('keswan.index');
Route::post('/cek-keswan/analyze-photo', [PublicKeswanController::class, 'analyzePhoto'])->name('keswan.analyze-photo');
Route::post('/cek-keswan/diagnose', [PublicKeswanController::class, 'diagnose'])->name('keswan.diagnose');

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

    Route::get('admin/peta', [SpatialMapController::class, 'index'])
        ->middleware('permission:spatial_maps.view')
        ->name('spatial-maps.index');
    Route::post('admin/peta', [SpatialMapController::class, 'store'])
        ->middleware('permission:spatial_maps.manage')
        ->name('spatial-maps.store');
    Route::match(['get', 'post'], 'admin/peta/upload-chunk', [SpatialMapController::class, 'uploadChunk'])
        ->middleware('permission:spatial_maps.manage')
        ->name('spatial-maps.upload-chunk');
    Route::post('admin/peta/convert-kmz', [SpatialMapController::class, 'convertKmz'])
        ->middleware('permission:spatial_maps.manage')
        ->name('spatial-maps.convert-kmz');
    Route::get('admin/peta/{spatialMap}/download', [SpatialMapController::class, 'downloadOriginal'])
        ->middleware('permission:spatial_maps.view')
        ->name('spatial-maps.download');
    Route::patch('admin/peta/{spatialMap}/toggle', [SpatialMapController::class, 'toggleActive'])
        ->middleware('permission:spatial_maps.manage')
        ->name('spatial-maps.toggle');
    Route::delete('admin/peta/{spatialMap}', [SpatialMapController::class, 'destroy'])
        ->middleware('permission:spatial_maps.manage')
        ->name('spatial-maps.destroy');

    Route::redirect('admin/keswan', '/admin/keswan/penyakit')
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.index');
    Route::get('admin/keswan/jenis-hewan', [AdminKeswanController::class, 'animalTypes'])
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.animal-types.index');
    Route::post('admin/keswan/animal-types', [AdminKeswanController::class, 'storeAnimalType'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.animal-types.store');
    Route::patch('admin/keswan/animal-types/{animalType}', [AdminKeswanController::class, 'updateAnimalType'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.animal-types.update');
    Route::delete('admin/keswan/animal-types/{animalType}', [AdminKeswanController::class, 'destroyAnimalType'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.animal-types.destroy');
    Route::get('admin/keswan/gejala', [AdminKeswanController::class, 'symptoms'])
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.symptoms.index');
    Route::post('admin/keswan/symptoms', [AdminKeswanController::class, 'storeSymptom'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.symptoms.store');
    Route::patch('admin/keswan/symptoms/{symptom}', [AdminKeswanController::class, 'updateSymptom'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.symptoms.update');
    Route::delete('admin/keswan/symptoms/{symptom}', [AdminKeswanController::class, 'destroySymptom'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.symptoms.destroy');
    Route::get('admin/keswan/penyakit', [AdminKeswanController::class, 'diseases'])
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.diseases.index');
    Route::get('admin/keswan/obat', [AdminKeswanController::class, 'medicines'])
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.medicines.index');
    Route::get('admin/keswan/artikel', [AdminKeswanController::class, 'articles'])
        ->middleware('permission:keswan.view')
        ->name('admin.keswan.articles.index');
    Route::post('admin/keswan/diseases', [AdminKeswanController::class, 'storeDisease'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.diseases.store');
    Route::patch('admin/keswan/diseases/{disease}', [AdminKeswanController::class, 'updateDisease'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.diseases.update');
    Route::delete('admin/keswan/diseases/{disease}', [AdminKeswanController::class, 'destroyDisease'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.diseases.destroy');
    Route::post('admin/keswan/medicines', [AdminKeswanController::class, 'storeMedicine'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.medicines.store');
    Route::patch('admin/keswan/medicines/{medicine}', [AdminKeswanController::class, 'updateMedicine'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.medicines.update');
    Route::delete('admin/keswan/medicines/{medicine}', [AdminKeswanController::class, 'destroyMedicine'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.medicines.destroy');
    Route::post('admin/keswan/articles', [AdminKeswanController::class, 'storeArticle'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.articles.store');
    Route::post('admin/keswan/articles/{article}', [AdminKeswanController::class, 'updateArticle'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.articles.update');
    Route::delete('admin/keswan/articles/{article}', [AdminKeswanController::class, 'destroyArticle'])
        ->middleware('permission:keswan.manage')
        ->name('admin.keswan.articles.destroy');

    Route::get('admin/hak-akses', [AccessMatrixController::class, 'index'])
        ->middleware('permission:access_matrix.view')
        ->name('admin.access-matrix.index');
    Route::post('admin/hak-akses/matrix', [AccessMatrixController::class, 'syncMatrix'])
        ->middleware('permission:access_matrix.manage')
        ->name('admin.access-matrix.sync');
    Route::post('admin/hak-akses/roles', [AccessMatrixController::class, 'storeRole'])
        ->middleware('permission:access_matrix.manage')
        ->name('admin.access-matrix.roles.store');
    Route::patch('admin/hak-akses/roles/{role}', [AccessMatrixController::class, 'updateRole'])
        ->middleware('permission:access_matrix.manage')
        ->name('admin.access-matrix.roles.update');
    Route::delete('admin/hak-akses/roles/{role}', [AccessMatrixController::class, 'destroyRole'])
        ->middleware('permission:access_matrix.manage')
        ->name('admin.access-matrix.roles.destroy');
    Route::patch('admin/hak-akses/users/{user}/role', [AccessMatrixController::class, 'assignUserRole'])
        ->middleware('permission:access_matrix.manage')
        ->name('admin.access-matrix.users.role');
    Route::post('admin/hak-akses/users', [AccessMatrixController::class, 'storeUser'])
        ->middleware('permission:users.manage')
        ->name('admin.access-matrix.users.store');
});

require __DIR__.'/settings.php';
