<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Additive only: existing OTC invoices and registered patient bills remain unchanged.
        Schema::table('invoices', function (Blueprint $table) {
            $table->string('walk_in_sale_mode', 24)->nullable();
            $table->string('walk_in_prescriber_name', 150)->nullable();
            $table->string('walk_in_prescription_reference', 100)->nullable();
            $table->date('walk_in_prescription_date')->nullable();
            $table->unsignedBigInteger('walk_in_prescription_verified_by')->nullable();
            $table->dateTime('walk_in_prescription_verified_at')->nullable();
        });
    }

    public function down(): void
    {
        // An issued invoice is an audit record; do not silently erase Rx verification.
        throw new RuntimeException('Supervised migration needed to remove prescription audit columns.');
    }
};
