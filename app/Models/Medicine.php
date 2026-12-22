<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Medicine extends Model
{
    protected $fillable = [
        'name',
        'active_ingredient',
        'category',
        'dosage_note',
        'requires_vet_prescription',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'requires_vet_prescription' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function diseases(): BelongsToMany
    {
        return $this->belongsToMany(Disease::class, 'disease_medicine')
            ->withPivot(['priority', 'note']);
    }

    public function symptoms(): BelongsToMany
    {
        return $this->belongsToMany(Symptom::class, 'medicine_symptom')
            ->withPivot(['priority', 'note'])
            ->orderByPivot('priority');
    }
}
