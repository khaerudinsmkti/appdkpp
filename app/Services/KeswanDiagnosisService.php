<?php

namespace App\Services;

use App\Models\AnimalType;
use App\Models\Disease;
use App\Models\KeswanCheckLog;
use App\Models\SiteSetting;
use App\Models\Symptom;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class KeswanDiagnosisService
{
    /**
     * Hybrid AI Stool Photo Analyzer:
     * Uses Gemini Vision API (when configured) to extract structured symptom codes
     * strictly matching the database `symptoms` table, with graceful fallback to Visual Picker.
     *
     * @param  Collection<int, Symptom>  $stoolSymptoms
     * @return array{
     *     mode: string,
     *     ai_available: bool,
     *     detected_symptom_ids: array<int, int>,
     *     detected_codes: array<int, string>,
     *     visual_summary: string,
     *     message: string
     * }
     */
    public function analyzeStoolPhoto(
        UploadedFile $photo,
        ?AnimalType $animalType,
        Collection $stoolSymptoms,
    ): array {
        $llm = SiteSetting::getLlmConfig();
        $apiKey = $llm['api_key'];
        $provider = $llm['provider'];
        $model = $llm['model'];
        $baseUrl = $llm['base_url'];

        if (! $llm['enabled'] || $apiKey === '') {
            return [
                'mode' => 'visual_picker_fallback',
                'ai_available' => false,
                'detected_symptom_ids' => [],
                'detected_codes' => [],
                'visual_summary' => 'Foto kotoran berhasil dimuat untuk referensi visual. Layanan Vision AI belum diaktifkan pada pengaturan admin, silakan pilih ciri kotoran yang paling mirip pada Visual Picker di bawah.',
                'message' => 'Foto berhasil diunggah. Lanjutkan dengan memilih ciri kotoran pada Visual Picker.',
            ];
        }

        try {
            $imageBytes = file_get_contents($photo->getRealPath());
            if ($imageBytes === false) {
                throw new \RuntimeException('Gagal membaca berkas gambar.');
            }

            $base64Image = base64_encode($imageBytes);
            $mimeType = $photo->getMimeType() ?: 'image/jpeg';

            $catalogLines = $stoolSymptoms->map(function (Symptom $s): string {
                return "- {$s->code}: {$s->name} ({$s->visual_hint})";
            })->implode("\n");

            $animalName = $animalType?->name ?? 'Hewan peliharaan/ternak';

            $prompt = <<<PROMPT
Anda adalah asisten ekstraksi ciri visual feses/kotoran hewan untuk sistem skrining kesehatan hewan DKPP Kabupaten Indramayu.
Jenis hewan: {$animalName}.

Analisis foto kotoran hewan yang dilampirkan dan cocokkan HANYA dengan daftar kode ciri berikut dari database kami:
{$catalogLines}

Aturan ketat:
1. Kembalikan HANYA JSON valid dengan format:
   {"detected_codes": ["kode_1"], "visual_summary": "ringkasan singkat pengamatan warna dan tekstur dalam bahasa Indonesia (maks 2 kalimat)"}
2. Jangan menyertakan kode yang tidak ada pada daftar di atas.
3. Jika foto buram, bukan foto kotoran hewan, atau tampak normal, kembalikan "detected_codes": [] dan jelaskan pada "visual_summary".
4. Jangan memberikan resep obat atau diagnosis pasti pada visual_summary.
PROMPT;

            if ($provider === 'gemini') {
                $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

                $response = Http::timeout(25)->post($endpoint, [
                    'contents' => [
                        [
                            'parts' => [
                                ['text' => $prompt],
                                [
                                    'inline_data' => [
                                        'mime_type' => $mimeType,
                                        'data' => $base64Image,
                                    ],
                                ],
                            ],
                        ],
                    ],
                    'generationConfig' => [
                        'responseMimeType' => 'application/json',
                        'temperature' => 0.1,
                    ],
                ]);

                if (! $response->successful()) {
                    throw new \RuntimeException('HTTP '.$response->status());
                }

                $rawText = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
            } else {
                $chatUrl = match ($provider) {
                    'openrouter' => 'https://openrouter.ai/api/v1/chat/completions',
                    'custom' => rtrim($baseUrl ?: 'https://api.openai.com/v1', '/').'/chat/completions',
                    default => 'https://api.openai.com/v1/chat/completions',
                };

                $response = Http::timeout(25)
                    ->withToken($apiKey)
                    ->post($chatUrl, [
                        'model' => $model,
                        'temperature' => 0.1,
                        'response_format' => ['type' => 'json_object'],
                        'messages' => [
                            [
                                'role' => 'user',
                                'content' => [
                                    ['type' => 'text', 'text' => $prompt],
                                    [
                                        'type' => 'image_url',
                                        'image_url' => [
                                            'url' => "data:{$mimeType};base64,{$base64Image}",
                                        ],
                                    ],
                                ],
                            ],
                        ],
                    ]);

                if (! $response->successful()) {
                    throw new \RuntimeException('HTTP '.$response->status());
                }

                $rawText = (string) data_get($response->json(), 'choices.0.message.content', '');
            }

            // Strip optional markdown code fences if a provider wraps JSON
            $cleanJson = preg_replace('/^```(?:json)?\s*|\s*```$/m', '', trim($rawText)) ?? trim($rawText);
            $parsed = json_decode($cleanJson, true);

            if (! is_array($parsed)) {
                throw new \RuntimeException('Respons AI bukan JSON valid.');
            }

            $validCodesMap = $stoolSymptoms->pluck('id', 'code')->all();
            $detectedCodes = collect($parsed['detected_codes'] ?? [])
                ->filter(fn ($code) => is_string($code) && isset($validCodesMap[$code]))
                ->unique()
                ->values()
                ->all();

            $detectedIds = collect($detectedCodes)
                ->map(fn (string $code) => (int) $validCodesMap[$code])
                ->values()
                ->all();

            $summary = trim((string) ($parsed['visual_summary'] ?? ''));
            if ($summary === '') {
                $summary = count($detectedIds) > 0
                    ? 'Vision AI berhasil mendeteksi ciri kotoran dan mencocokkannya dengan database gejala.'
                    : 'Foto telah dianalisis, namun tidak ada ciri abnormal yang terdeteksi secara jelas. Anda dapat memilih manual pada Visual Picker.';
            }

            return [
                'mode' => 'hybrid_ai',
                'ai_available' => true,
                'detected_symptom_ids' => $detectedIds,
                'detected_codes' => $detectedCodes,
                'visual_summary' => $summary,
                'message' => count($detectedIds) > 0
                    ? 'Analisis Vision AI selesai — '.count($detectedIds).' ciri kotoran otomatis dipilih.'
                    : 'Analisis Vision AI selesai — silakan verifikasi pilihan pada Visual Picker.',
            ];
        } catch (\Throwable $e) {
            Log::warning('Keswan Hybrid AI analysis fallback: '.$e->getMessage());

            return [
                'mode' => 'visual_picker_fallback',
                'ai_available' => false,
                'detected_symptom_ids' => [],
                'detected_codes' => [],
                'visual_summary' => 'Analisis Vision AI sedang tidak dapat dihubungi. Foto tetap dapat digunakan sebagai acuan, silakan pilih ciri kotoran pada Visual Picker di bawah.',
                'message' => 'Beralih ke mode Visual Picker manual.',
            ];
        }
    }

    /**
     * Weighted Rule-Based Disease Matching against database knowledge base.
     *
     * @param  array<int, int>  $symptomIds
     * @param  array<int, string>  $aiDetectedCodes
     * @return array{
     *     animal: array<string, mixed>,
     *     selected_symptoms: array<int, array<string, mixed>>,
     *     results: array<int, array<string, mixed>>,
     *     checked_at: string
     * }
     */
    public function diagnose(
        AnimalType $animalType,
        array $symptomIds,
        string $analysisMode = 'visual_picker',
        bool $hasStoolPhoto = false,
        array $aiDetectedCodes = [],
        ?string $aiSummary = null,
        ?string $kecamatan = null,
    ): array {
        $selectedIds = collect($symptomIds)
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();

        $selectedSymptoms = Symptom::query()
            ->whereIn('id', $selectedIds)
            ->with(['medicines' => fn ($q) => $q->where('is_active', true)])
            ->get(['id', 'code', 'name', 'category']);

        $diseases = Disease::query()
            ->where('animal_type_id', $animalType->id)
            ->where('is_active', true)
            ->with([
                'symptoms' => fn ($q) => $q->where('is_active', true),
                'medicines' => fn ($q) => $q->where('is_active', true),
            ])
            ->get();

        $scored = $diseases->map(function (Disease $disease) use ($selectedIds): ?array {
            $diseaseSymptoms = $disease->symptoms;
            if ($diseaseSymptoms->isEmpty()) {
                return null;
            }

            $totalWeight = 0;
            $matchedWeight = 0;
            $primaryMatchedCount = 0;
            $matchedSymptoms = [];

            foreach ($diseaseSymptoms as $symptom) {
                $weight = (int) ($symptom->pivot->weight ?? 3);
                $isPrimary = (bool) ($symptom->pivot->is_primary ?? false);
                $totalWeight += $weight;

                if ($selectedIds->contains($symptom->id)) {
                    $matchedWeight += $weight;
                    if ($isPrimary) {
                        $primaryMatchedCount++;
                    }
                    $matchedSymptoms[] = [
                        'id' => $symptom->id,
                        'name' => $symptom->name,
                        'category' => $symptom->category,
                        'is_primary' => $isPrimary,
                    ];
                }
            }

            if ($matchedWeight === 0 || $totalWeight === 0) {
                return null;
            }

            // Weighted recall + precision blend + primary symptom boost (capped at 96% for indicative screening)
            $diseaseCoverage = $matchedWeight / $totalWeight;
            $inputPrecision = count($matchedSymptoms) / max(1, $selectedIds->count());
            $rawScore = (($diseaseCoverage * 0.72) + ($inputPrecision * 0.28)) * 100;
            $rawScore += min(10, $primaryMatchedCount * 5);
            $confidence = (int) min(96, max(15, round($rawScore)));

            return [
                'id' => $disease->id,
                'name' => $disease->name,
                'severity' => $disease->severity,
                'is_contagious' => $disease->is_contagious,
                'confidence' => $confidence,
                'description' => $disease->description,
                'first_aid' => $disease->first_aid,
                'prevention' => $disease->prevention,
                'matched_symptoms' => $matchedSymptoms,
                'matched_count' => count($matchedSymptoms),
                'total_disease_symptoms' => $diseaseSymptoms->count(),
                'medicines' => $disease->medicines->map(fn ($med) => [
                    'id' => $med->id,
                    'name' => $med->name,
                    'active_ingredient' => $med->active_ingredient,
                    'category' => $med->category,
                    'dosage_note' => $med->dosage_note,
                    'requires_vet_prescription' => $med->requires_vet_prescription,
                    'note' => $med->pivot->note ?? null,
                    'priority' => (int) ($med->pivot->priority ?? 1),
                ])->values()->all(),
            ];
        })
            ->filter()
            ->sortByDesc('confidence')
            ->take(3)
            ->values();

        $topResult = $scored->first();

        KeswanCheckLog::create([
            'animal_type_id' => $animalType->id,
            'selected_symptom_ids' => $selectedIds->all(),
            'ai_detected_symptom_codes' => $aiDetectedCodes ?: null,
            'ai_summary' => $aiSummary,
            'has_stool_photo' => $hasStoolPhoto,
            'analysis_mode' => $analysisMode,
            'top_disease_id' => $topResult['id'] ?? null,
            'top_confidence' => $topResult['confidence'] ?? 0,
            'kecamatan' => $kecamatan,
        ]);

        $symptomMedicines = $selectedSymptoms
            ->flatMap(fn (Symptom $symptom) => $symptom->medicines->map(fn ($med) => [
                'id' => $med->id,
                'name' => $med->name,
                'active_ingredient' => $med->active_ingredient,
                'category' => $med->category,
                'dosage_note' => $med->dosage_note,
                'requires_vet_prescription' => $med->requires_vet_prescription,
                'note' => $med->pivot->note ?? "Disarankan untuk gejala: {$symptom->name}",
                'priority' => (int) ($med->pivot->priority ?? 1),
                'symptom_name' => $symptom->name,
            ]))
            ->unique('id')
            ->sortBy('priority')
            ->values()
            ->all();

        return [
            'animal' => [
                'id' => $animalType->id,
                'name' => $animalType->name,
                'category' => $animalType->category,
            ],
            'selected_symptoms' => $selectedSymptoms->map(fn (Symptom $s) => [
                'id' => $s->id,
                'code' => $s->code,
                'name' => $s->name,
                'category' => $s->category,
            ])->values()->all(),
            'symptom_medicines' => $symptomMedicines,
            'results' => $scored->all(),
            'checked_at' => now()->timezone('Asia/Jakarta')->format('d M Y, H.i').' WIB',
        ];
    }
}
