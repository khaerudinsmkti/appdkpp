<?php

namespace App\Http\Controllers;

use App\Models\Disease;
use App\Models\KeswanArticle;
use App\Models\SpatialMap;
use Inertia\Inertia;
use Inertia\Response;

class PublicPortalController extends Controller
{
    public function index(): Response
    {
        $activeMapsCount = SpatialMap::where('is_active', true)->count();
        $activeDiseasesCount = Disease::where('is_active', true)->count();
        $publishedArticlesCount = KeswanArticle::where('is_published', true)->count();

        return Inertia::render('portal', [
            'stats' => [
                'activeServices' => 2,
                'kecamatanCount' => 31,
                'activeMapsCount' => $activeMapsCount,
                'activeDiseasesCount' => $activeDiseasesCount,
                'publishedArticlesCount' => $publishedArticlesCount,
            ],
        ]);
    }
}
