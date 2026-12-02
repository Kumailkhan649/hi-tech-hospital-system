<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('investigation_catalog_entries', function (Blueprint $table) {
            $table->id();
            $table->string('source_document', 160);
            $table->unsignedInteger('source_row_number');
            $table->text('source_screen')->nullable();
            $table->text('source_scode')->nullable();
            $table->text('test_name_source');
            $table->text('category_source')->nullable();
            $table->text('unit_source')->nullable();
            $table->text('price_source')->nullable();
            $table->text('specimen_source')->nullable();
            $table->text('turnaround_time_source')->nullable();
            $table->text('review_flags')->nullable();
            $table->decimal('price', 10, 2)->nullable();
            $table->string('service_type', 60)->nullable();
            $table->boolean('is_approved')->default(false);
            $table->timestamps();

            $table->unique(
                ['source_document', 'source_row_number'],
                'investigation_catalog_source_unique'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('investigation_catalog_entries');
    }
};