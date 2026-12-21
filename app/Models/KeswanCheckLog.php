<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KeswanCheckLog extends Model
{
    protected $fillable = [
        'animal_type_id',
        'selected_symptom_ids',
        'ai_detected_symptom_codes',
        'ai_summary',
        'has_stool_photo',
        'analysis_mode',
        'top_disease_id',
        'top_confidence',
        'kecamatan',
    ];

    protected function casts(): array
    {
        return [
            'selected_symptom_ids' => 'array',
            'ai_detected_symptom_codes' => 'array',
            'has_stool_photo' => 'boolean',
            'top_confidence' => 'integer',
        ];
    }

    public function animalType(): BelongsTo
    {
        return $this->belongsTo(AnimalType::class);
    }

    public function topDisease(): BelongsTo
    {
        return $this->belongsTo(Disease::class, 'top_disease_id');
    }
}
