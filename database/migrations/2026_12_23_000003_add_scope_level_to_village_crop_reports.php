<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('village_crop_reports', function (Blueprint $table) {
            $table->string('scope_level', 20)->default('desa')->after('id')->index();
            $table->string('desa', 120)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('village_crop_reports', function (Blueprint $table) {
            $table->dropIndex(['scope_level']);
            $table->dropColumn('scope_level');
            $table->string('desa', 120)->nullable(false)->change();
        });
    }
};
