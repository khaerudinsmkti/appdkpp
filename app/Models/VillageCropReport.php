<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VillageCropReport extends Model
{
    protected $fillable = [
        'scope_level',
        'kecamatan',
        'desa',
        'commodity_id',
        'season_year',
        'season_type',
        'planting_date',
        'expected_harvest_date',
        'planting_area_ha',
        'drought_area_ha',
        'puso_area_ha',
        'drought_severity',
        'notes',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'season_year' => 'integer',
            'planting_date' => 'date:Y-m-d',
            'expected_harvest_date' => 'date:Y-m-d',
            'planting_area_ha' => 'float',
            'drought_area_ha' => 'float',
            'puso_area_ha' => 'float',
        ];
    }

    public function commodity(): BelongsTo
    {
        return $this->belongsTo(CropCommodity::class, 'commodity_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
