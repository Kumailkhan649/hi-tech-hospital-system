<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('radiology_images', function (Blueprint $table) {

            $table->id();

            $table->foreignId('radiology_request_id')
                ->constrained()
                ->cascadeOnDelete();

            $table->string('file_path');

            $table->string('file_type')
                ->nullable();

            $table->foreignId('uploaded_by')
                ->constrained('users');

            $table->timestamps();

        });
    }

public function down(): void
    {
        Schema::dropIfExists('radiology_images');
    }
};