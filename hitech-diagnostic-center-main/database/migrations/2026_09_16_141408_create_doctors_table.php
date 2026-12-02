<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('doctors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('qualification')->nullable();
            $table->string('specialization')->nullable();
            $table->string('license_number')->nullable()->unique();
            $table->unsignedInteger('experience_years')->nullable();
            $table->text('biography')->nullable();
            $table->string('signature')->nullable();
            $table->string('stamp')->nullable();
            $table->decimal('consultation_fee', 10, 2)->default(0);
            $table->json('availability_schedule')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('doctors');
    }
};