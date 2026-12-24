<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Schema;

class SiteSetting extends Model
{
    public const CACHE_KEY = 'site_branding_settings_v1';

    public const LLM_CACHE_KEY = 'site_llm_settings_v1';

    public const DEFAULT_SITE_NAME = 'SI Ketan AYU';

    public const DEFAULT_SITE_TAGLINE = 'Sistem Informasi Ketahanan Pangan Indramayu';

    public const DEFAULT_LOGO_URL = '/images/logo-emblem.png?v=2';

    public const DEFAULT_FAVICON_URL = '/favicon.png?v=2';

    protected $fillable = [
        'key',
        'value',
    ];

    /**
     * @return array{
     *   site_name: string,
     *   site_tagline: string,
     *   logo_url: string,
     *   favicon_url: string,
     *   has_custom_logo: bool,
     *   has_custom_favicon: bool
     * }
     */
    public static function getBranding(): array
    {
        try {
            return Cache::remember(self::CACHE_KEY, 3600, function () {
                if (! Schema::hasTable('site_settings')) {
                    return self::defaults();
                }

                $rows = self::query()
                    ->whereIn('key', ['site_name', 'site_tagline', 'logo_path', 'favicon_path'])
                    ->pluck('value', 'key');

                $logoPath = $rows->get('logo_path');
                $faviconPath = $rows->get('favicon_path');

                $hasCustomLogo = is_string($logoPath) && $logoPath !== '';
                $hasCustomFavicon = is_string($faviconPath) && $faviconPath !== '';

                return [
                    'site_name' => trim((string) ($rows->get('site_name') ?: self::DEFAULT_SITE_NAME)),
                    'site_tagline' => trim((string) ($rows->get('site_tagline') ?: self::DEFAULT_SITE_TAGLINE)),
                    'logo_url' => $hasCustomLogo ? '/storage/'.ltrim($logoPath, '/') : self::DEFAULT_LOGO_URL,
                    'favicon_url' => $hasCustomFavicon ? '/storage/'.ltrim($faviconPath, '/') : self::DEFAULT_FAVICON_URL,
                    'has_custom_logo' => $hasCustomLogo,
                    'has_custom_favicon' => $hasCustomFavicon,
                ];
            });
        } catch (\Throwable) {
            return self::defaults();
        }
    }

    public static function getLogoFilesystemPath(): string
    {
        try {
            if (Schema::hasTable('site_settings')) {
                $logoPath = self::query()->where('key', 'logo_path')->value('value');
                if (is_string($logoPath) && $logoPath !== '') {
                    $full = storage_path('app/public/'.ltrim($logoPath, '/'));
                    if (is_file($full)) {
                        return $full;
                    }
                }
            }
        } catch (\Throwable) {
            // Fallback to default
        }

        return public_path('images/logo-emblem.png');
    }

    public static function setValue(string $key, ?string $value): void
    {
        if ($value === null || $value === '') {
            self::query()->where('key', $key)->delete();
        } else {
            self::updateOrCreate(['key' => $key], ['value' => $value]);
        }

        Cache::forget(self::CACHE_KEY);
        Cache::forget(self::LLM_CACHE_KEY);
    }

    /**
     * @return array{
     *   enabled: bool,
     *   provider: string,
     *   model: string,
     *   base_url: string,
     *   api_key: string,
     *   has_api_key: bool,
     *   masked_api_key: string,
     *   source: string
     * }
     */
    public static function getLlmConfig(): array
    {
        try {
            $stored = Cache::remember(self::LLM_CACHE_KEY, 3600, function () {
                if (! Schema::hasTable('site_settings')) {
                    return [];
                }

                return self::query()
                    ->whereIn('key', [
                        'llm_enabled',
                        'llm_provider',
                        'llm_model',
                        'llm_base_url',
                        'llm_api_key_encrypted',
                    ])
                    ->pluck('value', 'key')
                    ->all();
            });
        } catch (\Throwable) {
            $stored = [];
        }

        $envKey = (string) config('services.gemini.key', '');
        $envModel = (string) config('services.gemini.model', 'gemini-2.0-flash');

        $decryptedKey = '';
        if (! empty($stored['llm_api_key_encrypted'])) {
            try {
                $decryptedKey = Crypt::decryptString((string) $stored['llm_api_key_encrypted']);
            } catch (\Throwable) {
                $decryptedKey = '';
            }
        }

        $usingDbKey = $decryptedKey !== '';
        $apiKey = $usingDbKey ? $decryptedKey : $envKey;
        $provider = (string) ($stored['llm_provider'] ?? 'gemini');
        if (! in_array($provider, ['gemini', 'openai', 'openrouter', 'custom'], true)) {
            $provider = 'gemini';
        }

        $defaultModelByProvider = match ($provider) {
            'openai' => 'gpt-4o-mini',
            'openrouter' => 'google/gemini-2.0-flash-001',
            'custom' => 'gpt-4o-mini',
            default => $envModel ?: 'gemini-2.0-flash',
        };

        $model = trim((string) ($stored['llm_model'] ?? '')) ?: $defaultModelByProvider;
        $baseUrl = trim((string) ($stored['llm_base_url'] ?? ''));

        $enabled = array_key_exists('llm_enabled', $stored)
            ? $stored['llm_enabled'] === '1'
            : ($apiKey !== '');

        return [
            'enabled' => $enabled,
            'provider' => $provider,
            'model' => $model,
            'base_url' => $baseUrl,
            'api_key' => $apiKey,
            'has_api_key' => $apiKey !== '',
            'masked_api_key' => self::maskSecret($apiKey),
            'source' => $usingDbKey ? 'database' : ($envKey !== '' ? 'env' : 'none'),
        ];
    }

    public static function isLlmConfigured(): bool
    {
        $cfg = self::getLlmConfig();

        return $cfg['enabled'] && $cfg['api_key'] !== '';
    }

    public static function setEncryptedLlmKey(?string $plainKey): void
    {
        if ($plainKey === null || trim($plainKey) === '') {
            self::setValue('llm_api_key_encrypted', null);

            return;
        }

        self::setValue('llm_api_key_encrypted', Crypt::encryptString(trim($plainKey)));
    }

    private static function maskSecret(string $secret): string
    {
        $len = strlen($secret);
        if ($len === 0) {
            return '';
        }
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($secret, 0, 4).str_repeat('•', min(12, $len - 8)).substr($secret, -4);
    }

    /**
     * @return array{
     *   site_name: string,
     *   site_tagline: string,
     *   logo_url: string,
     *   favicon_url: string,
     *   has_custom_logo: bool,
     *   has_custom_favicon: bool
     * }
     */
    private static function defaults(): array
    {
        return [
            'site_name' => self::DEFAULT_SITE_NAME,
            'site_tagline' => self::DEFAULT_SITE_TAGLINE,
            'logo_url' => self::DEFAULT_LOGO_URL,
            'favicon_url' => self::DEFAULT_FAVICON_URL,
            'has_custom_logo' => false,
            'has_custom_favicon' => false,
        ];
    }
}
