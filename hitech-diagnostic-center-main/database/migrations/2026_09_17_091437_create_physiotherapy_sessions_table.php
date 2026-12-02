<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('physiotherapy_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('physiotherapy_plan_id')->constrained('physiotherapy_plans')->cascadeOnDelete();
            $table->dateTime('session_date');
            $table->text('therapist_notes')->nullable();
            $table->text('progress_notes')->nullable();
            $table->enum('status', ['scheduled', 'completed', 'missed'])->default('scheduled');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('physiotherapy_sessions');
    }
};