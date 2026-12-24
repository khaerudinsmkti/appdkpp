<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('keswan_consultations', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_code', 32)->unique();
            $table->string('reporter_name', 120);
            $table->string('whatsapp_number', 32);
            $table->string('whatsapp_normalized', 32)->index();
            $table->string('kecamatan', 100)->index();
            $table->string('desa', 120)->index();
            $table->text('address');
            $table->foreignId('animal_type_id')->nullable()->constrained('animal_types')->nullOnDelete();
            $table->string('urgency', 20)->default('normal')->index(); // normal, darurat
            $table->text('question');
            $table->json('photos')->nullable();
            $table->string('status', 20)->default('pending')->index(); // pending, answered, closed
            $table->text('answer')->nullable();
            $table->string('vet_name', 120)->nullable();
            $table->foreignId('answered_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('answered_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('keswan_consultations');
    }
};
