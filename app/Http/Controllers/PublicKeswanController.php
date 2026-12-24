<?php

namespace App\Http\Controllers;

use App\Models\AnimalType;
use App\Models\Disease;
use App\Models\KeswanArticle;
use App\Models\KeswanCheckLog;
use App\Models\KeswanConsultation;
use App\Models\Medicine;
use App\Models\SiteSetting;
use App\Models\Symptom;
use App\Services\IndramayuVillageGeoService;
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
            ->get(['id', 'slug', 'name', 'category', 'description', 'icon', 'image_path']);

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

        $directory = IndramayuVillageGeoService::getDirectory();
        $captchaQuestion = $this->issueConsultationCaptcha(request());

        return Inertia::render('cek-keswan', [
            'animalTypes' => $animalTypes,
            'symptoms' => $symptoms,
            'articles' => $articles,
            'kecamatanList' => $directory['kecamatanList'],
            'villagesByKecamatan' => $directory['villagesByKecamatan'],
            'initialCaptchaQuestion' => $captchaQuestion,
            'aiEnabled' => SiteSetting::isLlmConfigured(),
            'stats' => [
                'totalAnimals' => $animalTypes->count(),
                'totalDiseases' => Disease::where('is_active', true)->count(),
                'totalMedicines' => Medicine::where('is_active', true)->count(),
                'totalChecks' => KeswanCheckLog::count(),
                'totalConsultations' => KeswanConsultation::count(),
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

    public function refreshCaptcha(Request $request): JsonResponse
    {
        return response()->json([
            'question' => $this->issueConsultationCaptcha($request),
        ]);
    }

    public function storeConsultation(Request $request): JsonResponse
    {
        // Layer 1: Honeypot check (hidden field must stay empty)
        if (trim((string) $request->input('website_hp', '')) !== '') {
            return response()->json([
                'message' => 'Permintaan ditolak oleh sistem keamanan.',
                'next_captcha_question' => $this->issueConsultationCaptcha($request),
            ], 422);
        }

        // Layer 2 & 3: Server-side Time-Trap (min 3s) & Math Captcha verification
        $captchaSession = $request->session()->get('keswan_consultation_captcha');
        $issuedAt = is_array($captchaSession) ? (int) ($captchaSession['issued_at'] ?? 0) : 0;
        $expectedAnswer = is_array($captchaSession) && array_key_exists('answer', $captchaSession)
            ? (int) $captchaSession['answer']
            : null;

        if ($expectedAnswer === null || $issuedAt <= 0) {
            return response()->json([
                'message' => 'Sesi verifikasi keamanan telah kedaluwarsa. Silakan jawab soal keamanan baru.',
                'next_captcha_question' => $this->issueConsultationCaptcha($request),
            ], 422);
        }

        if ((now()->timestamp - $issuedAt) < 3) {
            return response()->json([
                'message' => 'Pengiriman terlalu cepat. Mohon periksa kembali isian Anda lalu coba lagi.',
                'next_captcha_question' => $captchaSession['question'] ?? $this->issueConsultationCaptcha($request),
            ], 422);
        }

        $validated = $request->validate([
            'reporter_name' => ['required', 'string', 'max:120'],
            'whatsapp_number' => ['required', 'string', 'min:9', 'max:25'],
            'kecamatan' => ['required', 'string', 'max:100'],
            'desa' => ['required', 'string', 'max:120'],
            'address' => ['required', 'string', 'max:500'],
            'animal_type_id' => ['nullable', 'integer', 'exists:animal_types,id'],
            'urgency' => ['nullable', 'in:normal,darurat'],
            'question' => ['required', 'string', 'min:10', 'max:2500'],
            'captcha_answer' => ['required', 'numeric'],
            'photos' => ['nullable', 'array', 'max:4'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        if ((int) $validated['captcha_answer'] !== $expectedAnswer) {
            return response()->json([
                'message' => 'Jawaban verifikasi keamanan (captcha) salah. Silakan coba soal baru.',
                'errors' => [
                    'captcha_answer' => ['Jawaban captcha tidak sesuai.'],
                ],
                'next_captcha_question' => $this->issueConsultationCaptcha($request),
            ], 422);
        }

        $normalizedWa = KeswanConsultation::normalizeWhatsapp($validated['whatsapp_number']);
        if (strlen($normalizedWa) < 10 || strlen($normalizedWa) > 16) {
            return response()->json([
                'message' => 'Format nomor WhatsApp tidak valid. Gunakan format 08... atau 628...',
                'errors' => [
                    'whatsapp_number' => ['Format nomor WhatsApp tidak valid.'],
                ],
                'next_captcha_question' => $this->issueConsultationCaptcha($request),
            ], 422);
        }

        // Layer 4: Anti-duplicate submission within 5 minutes
        $duplicateExists = KeswanConsultation::query()
            ->where('whatsapp_normalized', $normalizedWa)
            ->where('question', trim($validated['question']))
            ->where('created_at', '>=', now()->subMinutes(5))
            ->exists();

        if ($duplicateExists) {
            return response()->json([
                'message' => 'Pertanyaan yang sama baru saja dikirim dalam 5 menit terakhir. Silakan cek pada tab Lacak & Riwayat.',
                'next_captcha_question' => $this->issueConsultationCaptcha($request),
            ], 422);
        }

        $photoPaths = [];
        if ($request->hasFile('photos')) {
            foreach ($request->file('photos') as $file) {
                $photoPaths[] = $file->store('keswan-consultations', 'public');
            }
        }

        $consultation = KeswanConsultation::create([
            'ticket_code' => KeswanConsultation::generateTicketCode(),
            'reporter_name' => trim($validated['reporter_name']),
            'whatsapp_number' => trim($validated['whatsapp_number']),
            'whatsapp_normalized' => $normalizedWa,
            'kecamatan' => strtoupper(trim($validated['kecamatan'])),
            'desa' => strtoupper(trim($validated['desa'])),
            'address' => trim($validated['address']),
            'animal_type_id' => $validated['animal_type_id'] ?? null,
            'urgency' => $validated['urgency'] ?? 'normal',
            'question' => trim($validated['question']),
            'photos' => $photoPaths ?: null,
            'status' => 'pending',
        ]);

        $consultation->load('animalType:id,name');
        $nextCaptcha = $this->issueConsultationCaptcha($request);

        return response()->json([
            'ok' => true,
            'message' => 'Pertanyaan konsultasi berhasil dikirim. Dokter hewan DKPP Indramayu akan segera menjawab.',
            'next_captcha_question' => $nextCaptcha,
            'consultation' => [
                'id' => $consultation->id,
                'ticket_code' => $consultation->ticket_code,
                'reporter_name' => $consultation->reporter_name,
                'whatsapp_number' => $consultation->whatsapp_number,
                'kecamatan' => $consultation->kecamatan,
                'desa' => $consultation->desa,
                'animal_name' => $consultation->animalType?->name ?? 'Umum / Lainnya',
                'urgency' => $consultation->urgency,
                'question' => $consultation->question,
                'photo_urls' => $consultation->photo_urls,
                'status' => $consultation->status,
                'created_at' => $consultation->created_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB',
            ],
        ], 201);
    }

    private function issueConsultationCaptcha(Request $request): string
    {
        $a = random_int(2, 12);
        $b = random_int(1, 9);
        $useAdd = random_int(0, 1) === 1;

        if (! $useAdd && $b > $a) {
            [$a, $b] = [$b, $a];
        }

        $question = $useAdd ? "{$a} + {$b} = ?" : "{$a} - {$b} = ?";
        $answer = $useAdd ? ($a + $b) : ($a - $b);

        $request->session()->put('keswan_consultation_captcha', [
            'question' => $question,
            'answer' => $answer,
            'issued_at' => now()->timestamp,
        ]);

        return $question;
    }

    public function trackConsultations(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'whatsapp_number' => ['required', 'string', 'min:9', 'max:25'],
        ]);

        $normalizedWa = KeswanConsultation::normalizeWhatsapp($validated['whatsapp_number']);
        if (strlen($normalizedWa) < 10) {
            return response()->json([
                'message' => 'Masukkan nomor WhatsApp yang valid (minimal 10 digit).',
                'items' => [],
            ], 422);
        }

        $items = KeswanConsultation::query()
            ->with('animalType:id,name')
            ->where('whatsapp_normalized', $normalizedWa)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn (KeswanConsultation $c) => [
                'id' => $c->id,
                'ticket_code' => $c->ticket_code,
                'reporter_name' => $c->reporter_name,
                'kecamatan' => $c->kecamatan,
                'desa' => $c->desa,
                'animal_name' => $c->animalType?->name ?? 'Umum / Lainnya',
                'urgency' => $c->urgency,
                'question' => $c->question,
                'photo_urls' => $c->photo_urls,
                'status' => $c->status,
                'answer' => $c->answer,
                'vet_name' => $c->vet_name,
                'created_at' => $c->created_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB',
                'answered_at' => $c->answered_at?->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB',
            ])
            ->values();

        return response()->json([
            'ok' => true,
            'count' => $items->count(),
            'items' => $items,
        ]);
    }
}
