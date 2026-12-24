<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class KeswanConsultation extends Model
{
    protected $fillable = [
        'ticket_code',
        'reporter_name',
        'whatsapp_number',
        'whatsapp_normalized',
        'kecamatan',
        'desa',
        'address',
        'animal_type_id',
        'urgency',
        'question',
        'photos',
        'status',
        'answer',
        'vet_name',
        'answered_by',
        'answered_at',
    ];

    protected $appends = ['photo_urls'];

    protected function casts(): array
    {
        return [
            'photos' => 'array',
            'answered_at' => 'datetime',
        ];
    }

    public static function normalizeWhatsapp(string $input): string
    {
        $digits = preg_replace('/\D+/', '', $input) ?? '';
        if ($digits === '') {
            return '';
        }

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        if (str_starts_with($digits, '8')) {
            return '62'.$digits;
        }

        return $digits;
    }

    public static function generateTicketCode(): string
    {
        $prefix = 'KSL-'.now()->format('ym').'-';

        for ($i = 0; $i < 10; $i++) {
            $code = $prefix.strtoupper(Str::random(4));
            if (! self::where('ticket_code', $code)->exists()) {
                return $code;
            }
        }

        return $prefix.strtoupper(Str::random(6));
    }

    /**
     * @return array<int, string>
     */
    public function getPhotoUrlsAttribute(): array
    {
        $items = is_array($this->photos) ? $this->photos : [];

        return collect($items)
            ->filter(fn ($p) => is_string($p) && $p !== '')
            ->map(function (string $path): string {
                if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
                    return $path;
                }

                return '/storage/'.ltrim($path, '/');
            })
            ->values()
            ->all();
    }

    public function animalType(): BelongsTo
    {
        return $this->belongsTo(AnimalType::class);
    }

    public function answeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'answered_by');
    }
}
