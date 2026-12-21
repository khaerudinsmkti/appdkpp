<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Disease extends Model
{
    protected $fillable = [
        'animal_type_id',
        'slug',
        'name',
        'severity',
        'is_contagious',
        'description',
        'first_aid',
        'prevention',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_contagious' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function animalType(): BelongsTo
    {
        return $this->belongsTo(AnimalType::class);
    }

    public function symptoms(): BelongsToMany
    {
        return $this->belongsToMany(Symptom::class, 'disease_symptom')
            ->withPivot(['weight', 'is_primary']);
    }

    public function medicines(): BelongsToMany
    {
        return $this->belongsToMany(Medicine::class, 'disease_medicine')
            ->withPivot(['priority', 'note'])
            ->orderBy('disease_medicine.priority');
    }
}
