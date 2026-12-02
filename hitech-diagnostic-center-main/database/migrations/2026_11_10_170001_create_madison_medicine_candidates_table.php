<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('madison_medicine_candidates', function (Blueprint $table) {
            $table->id();
            $table->string('source_kind', 40);
            $table->string('source_pdf', 255);
            $table->unsignedSmallInteger('screenshot');
            $table->unsignedSmallInteger('source_row');
            $table->unsignedSmallInteger('image_y')->nullable();
            $table->string('medicine_type_source', 100)->nullable();
            $table->text('medicine_name_source');
            $table->string('sale_price_text', 100)->nullable();
            $table->decimal('sale_price', 10, 2)->nullable();
            $table->decimal('ocr_confidence', 5, 2)->nullable();
            $table->text('review_flags')->nullable();
            $table->string('review_status', 40)->default('pending');
            $table->unsignedInteger('quantity_confirmed')->nullable();
            $table->decimal('purchase_price_confirmed', 10, 2)->nullable();
            $table->string('batch_number_confirmed', 100)->nullable();
            $table->date('expiry_date_confirmed')->nullable();
            $table->timestamps();
            $table->unique(['source_kind','source_pdf','screenshot','source_row'], 'madison_candidate_source_unique');
            $table->index(['source_kind', 'review_status'], 'madison_review_kind_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('madison_medicine_candidates');
    }
};
