<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('medicines', 'brand')) {
            Schema::table('medicines', function (Blueprint $table) {
                $table->string('brand', 255)->nullable()->after('name');
            });
        }

        if (!Schema::hasColumn('medicines', 'manufacturer')) {
            Schema::table('medicines', function (Blueprint $table) {
                $table->string('manufacturer', 255)->nullable()->after('brand');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('medicines', 'manufacturer')) {
            Schema::table('medicines', function (Blueprint $table) {
                $table->dropColumn('manufacturer');
            });
        }

        if (Schema::hasColumn('medicines', 'brand')) {
            Schema::table('medicines', function (Blueprint $table) {
                $table->dropColumn('brand');
            });
        }
    }
};