<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('visitor_logs', function (Blueprint $table) {
            $table->id();
            $table->string('visitor_category', 50)->index();
            $table->string('custom_category', 120)->nullable();
            $table->string('entry_page', 120)->default('/')->index();
            $table->string('device_type', 20)->default('desktop'); // mobile, desktop
            $table->string('visitor_hash', 64)->index();
            $table->date('visited_date')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('visitor_logs');
    }
};
