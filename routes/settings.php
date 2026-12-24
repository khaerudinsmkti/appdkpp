<?php

use App\Http\Controllers\Settings\BrandingController;
use App\Http\Controllers\Settings\LlmApiController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');

    Route::get('settings/branding', [BrandingController::class, 'edit'])
        ->middleware('permission:branding.manage')
        ->name('branding.edit');
    Route::post('settings/branding', [BrandingController::class, 'update'])
        ->middleware('permission:branding.manage')
        ->name('branding.update');
    Route::post('settings/branding/reset', [BrandingController::class, 'reset'])
        ->middleware('permission:branding.manage')
        ->name('branding.reset');

    Route::get('settings/llm-api', [LlmApiController::class, 'edit'])
        ->middleware('permission:llm_api.manage')
        ->name('llm-api.edit');
    Route::post('settings/llm-api', [LlmApiController::class, 'update'])
        ->middleware('permission:llm_api.manage')
        ->name('llm-api.update');
    Route::post('settings/llm-api/test', [LlmApiController::class, 'testConnection'])
        ->middleware('permission:llm_api.manage')
        ->name('llm-api.test');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');
