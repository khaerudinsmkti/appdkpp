<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;
use Inertia\Response;

class LlmApiController extends Controller
{
    public function edit(): Response
    {
        $cfg = SiteSetting::getLlmConfig();

        return Inertia::render('settings/llm-api', [
            'llmConfig' => [
                'enabled' => $cfg['enabled'],
                'provider' => $cfg['provider'],
                'model' => $cfg['model'],
                'base_url' => $cfg['base_url'],
                'has_api_key' => $cfg['has_api_key'],
                'masked_api_key' => $cfg['masked_api_key'],
                'source' => $cfg['source'],
            ],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'provider' => ['required', 'string', 'in:gemini,openai,openrouter,custom'],
            'model' => ['required', 'string', 'max:120'],
            'base_url' => ['nullable', 'url', 'max:255'],
            'api_key' => ['nullable', 'string', 'max:500'],
            'clear_api_key' => ['nullable', 'boolean'],
        ]);

        SiteSetting::setValue('llm_enabled', $validated['enabled'] ? '1' : '0');
        SiteSetting::setValue('llm_provider', $validated['provider']);
        SiteSetting::setValue('llm_model', trim($validated['model']));
        SiteSetting::setValue('llm_base_url', trim((string) ($validated['base_url'] ?? '')));

        if (! empty($validated['clear_api_key'])) {
            SiteSetting::setEncryptedLlmKey(null);
        } elseif (! empty($validated['api_key'])) {
            SiteSetting::setEncryptedLlmKey($validated['api_key']);
        }

        return back()->with('status', 'Pengaturan API LLM (Vision AI Keswan) berhasil disimpan dengan aman.');
    }

    public function testConnection(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'provider' => ['required', 'string', 'in:gemini,openai,openrouter,custom'],
            'model' => ['required', 'string', 'max:120'],
            'base_url' => ['nullable', 'url', 'max:255'],
            'api_key' => ['nullable', 'string', 'max:500'],
        ]);

        $stored = SiteSetting::getLlmConfig();
        $apiKey = trim((string) ($validated['api_key'] ?? '')) ?: $stored['api_key'];
        $provider = $validated['provider'];
        $model = trim($validated['model']);
        $baseUrl = trim((string) ($validated['base_url'] ?? ''));

        if ($apiKey === '') {
            return response()->json([
                'ok' => false,
                'message' => 'API Key belum diisi atau belum tersimpan.',
            ], 422);
        }

        try {
            if ($provider === 'gemini') {
                $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";
                $res = Http::timeout(15)->post($endpoint, [
                    'contents' => [
                        ['parts' => [['text' => 'Balas singkat: OK']]],
                    ],
                    'generationConfig' => ['maxOutputTokens' => 10],
                ]);

                if ($res->successful()) {
                    return response()->json([
                        'ok' => true,
                        'message' => "Koneksi Gemini ({$model}) berhasil terhubung!",
                    ]);
                }

                $errMsg = (string) data_get($res->json(), 'error.message', 'HTTP '.$res->status());

                return response()->json([
                    'ok' => false,
                    'message' => "Gagal terhubung ke Gemini: {$errMsg}",
                ], 422);
            }

            $chatUrl = match ($provider) {
                'openrouter' => 'https://openrouter.ai/api/v1/chat/completions',
                'custom' => rtrim($baseUrl ?: 'https://api.openai.com/v1', '/').'/chat/completions',
                default => 'https://api.openai.com/v1/chat/completions',
            };

            $res = Http::timeout(15)
                ->withToken($apiKey)
                ->post($chatUrl, [
                    'model' => $model,
                    'messages' => [
                        ['role' => 'user', 'content' => 'Balas singkat: OK'],
                    ],
                    'max_tokens' => 10,
                ]);

            if ($res->successful()) {
                return response()->json([
                    'ok' => true,
                    'message' => "Koneksi {$provider} ({$model}) berhasil terhubung!",
                ]);
            }

            $errMsg = (string) data_get($res->json(), 'error.message', 'HTTP '.$res->status());

            return response()->json([
                'ok' => false,
                'message' => "Gagal terhubung ke {$provider}: {$errMsg}",
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'ok' => false,
                'message' => 'Gagal menghubungi server LLM: '.$e->getMessage(),
            ], 422);
        }
    }
}
