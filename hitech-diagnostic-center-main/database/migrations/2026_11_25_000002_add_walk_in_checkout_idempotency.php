<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Additive, nullable: existing and historic invoices remain unchanged.
        Schema::table('invoices', function (Blueprint $table) {
            $table->uuid('walk_in_checkout_token')->nullable()->unique('walkin_checkout_token_unique');
            $table->string('walk_in_request_hash', 64)->nullable();
        });
    }

    public function down(): void
    {
        // Never discard idempotency metadata for real issued invoices.
        throw new RuntimeException('Cannot rollback walk-in checkout idempotency without a supervised data migration.');
    }
};
