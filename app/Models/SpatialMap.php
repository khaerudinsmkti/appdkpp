<?php

namespace App\Models;

use Database\Factories\SpatialMapFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $type
 * @property int $year
 * @property string $kecamatan
 * @property string $name
 * @property string|null $description
 * @property string $file_path
 * @property string|null $original_filename
 * @property int $feature_count
 * @property float|null $total_area_ha
 * @property array<int, float>|null $bbox
 * @property bool $is_active
 * @property int|null $uploaded_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'type',
    'year',
    'kecamatan',
    'name',
    'description',
    'file_path',
    'original_filename',
    'feature_count',
    'total_area_ha',
    'bbox',
    'is_active',
    'uploaded_by',
])]
class SpatialMap extends Model
{
    /** @use HasFactory<SpatialMapFactory> */
    use HasFactory;

    public const TYPE_LP2B = 'LP2B';

    public const TYPE_LSD = 'LSD';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'feature_count' => 'integer',
            'total_area_ha' => 'float',
            'bbox' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Get the user who uploaded this spatial map.
     *
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /**
     * Scope to active spatial maps.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
