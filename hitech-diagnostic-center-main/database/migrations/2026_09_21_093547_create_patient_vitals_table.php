<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('patient_vitals', function (Blueprint $table) {
            $table->id();

            $table->foreignId('patient_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->decimal('temperature', 5, 2)->nullable();

            $table->string('blood_pressure')->nullable();

            $table->integer('heart_rate')->nullable();

            $table->decimal('weight', 5, 2)->nullable();

            $table->decimal('height', 5, 2)->nullable();

            $table->integer('oxygen_level')->nullable();

            $table->foreignId('recorded_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('patient_vitals');
    }
};