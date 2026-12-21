<?php

namespace App\Http\Controllers;

use App\Models\AnimalType;
use App\Models\Disease;
use App\Models\KeswanArticle;
use App\Models\KeswanCheckLog;
use App\Models\Medicine;
use App\Models\Symptom;
use App\Services\KeswanDiagnosisService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicKeswanController extends Controller
{
    public function __construct(public KeswanDiagnosisService $diagnosisService) {}

    public function index(): Response
    {
        $animalTypes = AnimalType::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get(['id', 'slug', 'name', 'category', 'description', 'icon']);

        $symptoms = Symptom::query()
            ->where('is_active', true)
            ->orderBy('category')
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'category', 'description', 'visual_color', 'visual_hint']);

        $articles = KeswanArticle::query()
            ->where('is_published', true)
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->get(['id', 'slug', 'title', 'category', 'excerpt', 'image_path', 'content', 'author_name', 'published_at'])
            ->map(fn (KeswanArticle $article) => [
                'id' => $article->id,
                'slug' => $article->slug,
                'title' => $article->title,
                'category' => $article->category,
                'excerpt' => $article->excerpt,
                'image_url' => $article->image_url,
                'content' => $article->content,
                'author_name' => $article->author_name,
                'published_at' => $article->published_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y') ?? '-',
            ]);

        return Inertia::render('cek-keswan', [
            'animalTypes' => $animalTypes,
            'symptoms' => $symptoms,
            'articles' => $articles,
            'aiEnabled' => ! empty(config('services.gemini.key')),
            'stats' => [
                'totalAnimals' => $animalTypes->count(),
                'totalDiseases' => Disease::where('is_active', true)->count(),
                'totalMedicines' => Medicine::where('is_active', true)->count(),
                'totalChecks' => KeswanCheckLog::count(),
            ],
        ]);
    }

    public function analyzePhoto(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'animal_type_id' => ['nullable', 'integer', 'exists:animal_types,id'],
        ]);

        $animalType = isset($validated['animal_type_id'])
            ? AnimalType::find($validated['animal_type_id'])
            : null;

        $stoolSymptoms = Symptom::query()
            ->where('is_active', true)
            ->where('category', 'kotoran')
            ->get();

        $analysis = $this->diagnosisService->analyzeStoolPhoto(
            $request->file('photo'),
            $animalType,
            $stoolSymptoms,
        );

        return response()->json($analysis);
    }

    public function diagnose(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'animal_type_id' => ['required', 'integer', 'exists:animal_types,id'],
            'symptom_ids' => ['required', 'array', 'min:1'],
            'symptom_ids.*' => ['integer', 'exists:symptoms,id'],
            'analysis_mode' => ['nullable', 'string', 'in:manual,hybrid_ai,visual_picker'],
            'has_stool_photo' => ['nullable', 'boolean'],
            'ai_detected_symptom_codes' => ['nullable', 'array'],
            'ai_detected_symptom_codes.*' => ['string'],
            'ai_summary' => ['nullable', 'string', 'max:1000'],
            'kecamatan' => ['nullable', 'string', 'max:80'],
        ]);

        $animalType = AnimalType::findOrFail($validated['animal_type_id']);

        $result = $this->diagnosisService->diagnose(
            animalType: $animalType,
            symptomIds: $validated['symptom_ids'],
            analysisMode: $validated['analysis_mode'] ?? 'visual_picker',
            hasStoolPhoto: (bool) ($validated['has_stool_photo'] ?? false),
            aiDetectedCodes: $validated['ai_detected_symptom_codes'] ?? [],
            aiSummary: $validated['ai_summary'] ?? null,
            kecamatan: $validated['kecamatan'] ?? null,
        );

        return response()->json($result);
    }
}
