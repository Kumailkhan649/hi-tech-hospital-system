<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {

            $table->foreignId('medicine_id')
                ->nullable()
                ->after('consultation_id')
                ->constrained('medicines')
                ->nullOnDelete();

        });
    }

public function down(): void
    {
        Schema::table('prescriptions', function (Blueprint $table) {

            $table->dropForeign(['medicine_id']);

            $table->dropColumn('medicine_id');

        });
    }
};