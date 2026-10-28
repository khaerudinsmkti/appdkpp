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
        Schema::create('spatial_maps', function (Blueprint $table) {
            $table->id();
            $table->string('type', 16)->index(); // 'LP2B' or 'LSD'
            $table->unsignedSmallInteger('year')->index();
            $table->string('kecamatan', 100)->index();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('file_path');
            $table->string('original_filename')->nullable();
            $table->unsignedInteger('feature_count')->default(0);
            $table->decimal('total_area_ha', 12, 2)->nullable();
            $table->json('bbox')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('spatial_maps');
    }
};
