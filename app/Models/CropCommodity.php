<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CropCommodity extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'harvest_days',
        'default_productivity_ton_ha',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'harvest_days' => 'integer',
            'default_productivity_ton_ha' => 'float',
            'is_active' => 'boolean',
        ];
    }

    public function reports(): HasMany
    {
        return $this->hasMany(VillageCropReport::class, 'commodity_id');
    }
}
