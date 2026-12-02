<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lab_results', function (Blueprint $table) {

            $table->id();

$table->foreignId('lab_request_id')
                ->constrained()
                ->cascadeOnDelete();

$table->text('result')
                ->nullable();

$table->string('report_file')
                ->nullable();

$table->text('notes')
                ->nullable();

$table->foreignId('created_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

$table->foreignId('verified_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();

$table->timestamp('verified_at')
                ->nullable();

$table->timestamps();

        });
    }

public function down(): void
    {
        Schema::dropIfExists('lab_results');
    }
};