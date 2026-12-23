<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('crop_commodities', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->unsignedSmallInteger('harvest_days')->default(115);
            $table->decimal('default_productivity_ton_ha', 6, 2)->default(6.50);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('village_crop_reports', function (Blueprint $table) {
            $table->id();
            $table->string('kecamatan', 100)->index();
            $table->string('desa', 120)->index();
            $table->foreignId('commodity_id')->constrained('crop_commodities')->cascadeOnDelete();
            $table->unsignedSmallInteger('season_year')->index();
            $table->string('season_type', 20)->default('MT1')->index(); // MT1, MT2, MT3
            $table->date('planting_date');
            $table->date('expected_harvest_date')->index();
            $table->decimal('planting_area_ha', 10, 2)->default(0);
            $table->decimal('drought_area_ha', 10, 2)->default(0);
            $table->decimal('puso_area_ha', 10, 2)->default(0);
            $table->string('drought_severity', 20)->default('none'); // none, ringan, sedang, berat
            $table->text('notes')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['kecamatan', 'desa', 'season_year', 'season_type'], 'vcr_loc_season_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('village_crop_reports');
        Schema::dropIfExists('crop_commodities');
    }
};
