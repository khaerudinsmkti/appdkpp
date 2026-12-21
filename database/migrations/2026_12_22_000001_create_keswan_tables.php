<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('animal_types', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 60)->unique();
            $table->string('name', 100);
            $table->string('category', 30)->default('ternak'); // ternak, unggas, kesayangan
            $table->string('description', 255)->nullable();
            $table->string('icon', 40)->default('paw-print');
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('symptoms', function (Blueprint $table) {
            $table->id();
            $table->string('code', 60)->unique();
            $table->string('name', 150);
            $table->string('category', 30)->default('fisik'); // fisik, kotoran, perilaku, nafsu_makan
            $table->string('description', 255)->nullable();
            $table->string('visual_color', 30)->nullable();
            $table->string('visual_hint', 180)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('diseases', function (Blueprint $table) {
            $table->id();
            $table->foreignId('animal_type_id')->constrained('animal_types')->cascadeOnDelete();
            $table->string('slug', 120)->unique();
            $table->string('name', 160);
            $table->string('severity', 20)->default('sedang'); // ringan, sedang, darurat
            $table->boolean('is_contagious')->default(false);
            $table->text('description');
            $table->text('first_aid');
            $table->text('prevention')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('disease_symptom', function (Blueprint $table) {
            $table->id();
            $table->foreignId('disease_id')->constrained('diseases')->cascadeOnDelete();
            $table->foreignId('symptom_id')->constrained('symptoms')->cascadeOnDelete();
            $table->unsignedTinyInteger('weight')->default(3);
            $table->boolean('is_primary')->default(false);
            $table->unique(['disease_id', 'symptom_id']);
        });

        Schema::create('medicines', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('active_ingredient', 180)->nullable();
            $table->string('category', 40)->default('suportif'); // vitamin, elektrolit, antiparasit, antibiotik, antiseptik, suportif
            $table->text('dosage_note');
            $table->boolean('requires_vet_prescription')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('disease_medicine', function (Blueprint $table) {
            $table->id();
            $table->foreignId('disease_id')->constrained('diseases')->cascadeOnDelete();
            $table->foreignId('medicine_id')->constrained('medicines')->cascadeOnDelete();
            $table->unsignedTinyInteger('priority')->default(1);
            $table->string('note', 255)->nullable();
            $table->unique(['disease_id', 'medicine_id']);
        });

        Schema::create('keswan_articles', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 160)->unique();
            $table->string('title', 200);
            $table->string('category', 40)->default('edukasi'); // edukasi, pencegahan, wabah, nutrisi
            $table->string('excerpt', 320);
            $table->longText('content');
            $table->string('author_name', 120)->default('Bidang Keswan DKPP Indramayu');
            $table->boolean('is_published')->default(true);
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
        });

        Schema::create('keswan_check_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('animal_type_id')->nullable()->constrained('animal_types')->nullOnDelete();
            $table->json('selected_symptom_ids');
            $table->json('ai_detected_symptom_codes')->nullable();
            $table->text('ai_summary')->nullable();
            $table->boolean('has_stool_photo')->default(false);
            $table->string('analysis_mode', 30)->default('visual_picker'); // manual, hybrid_ai, visual_picker
            $table->foreignId('top_disease_id')->nullable()->constrained('diseases')->nullOnDelete();
            $table->unsignedTinyInteger('top_confidence')->default(0);
            $table->string('kecamatan', 80)->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('keswan_check_logs');
        Schema::dropIfExists('keswan_articles');
        Schema::dropIfExists('disease_medicine');
        Schema::dropIfExists('medicines');
        Schema::dropIfExists('disease_symptom');
        Schema::dropIfExists('diseases');
        Schema::dropIfExists('symptoms');
        Schema::dropIfExists('animal_types');
    }
};
