<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->unsignedBigInteger('patient_id')->nullable()->change();
            $table->string('walk_in_customer_name', 150)->nullable();
            $table->string('walk_in_customer_phone', 40)->nullable();
        });

        Schema::table('dispensed_medicines', function (Blueprint $table) {
            $table->unsignedBigInteger('patient_id')->nullable()->change();
        });

        Schema::table('medicines', function (Blueprint $table) {
            // Fail closed: existing medicines require admin review before OTC sale.
            $table->boolean('is_otc')->default(false);
        });
    }

    public function down(): void
    {
        // Never make guest invoices invalid during rollback.
        if (DB::table('invoices')->whereNull('patient_id')->exists() ||
            DB::table('dispensed_medicines')->whereNull('patient_id')->exists()) {
            throw new RuntimeException('Walk-in sales exist: migration rollback would orphan bills. Keep schema and restore application source only.');
        }

        Schema::table('medicines', fn (Blueprint $table) => $table->dropColumn('is_otc'));
        Schema::table('dispensed_medicines', function (Blueprint $table) {
            $table->unsignedBigInteger('patient_id')->nullable(false)->change();
        });
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['walk_in_customer_name', 'walk_in_customer_phone']);
            $table->unsignedBigInteger('patient_id')->nullable(false)->change();
        });
    }
};
