<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pharmacy_dispensing_cancellations', function (Blueprint $table) {
            $table->id();
            // No FK cascade: the cancellation ledger survives deletion of original records.
            $table->unsignedBigInteger('invoice_id')->nullable()->unique();
            $table->string('invoice_number')->nullable();
            $table->string('walk_in_checkout_token')->nullable()->unique();
            $table->unsignedBigInteger('dispensed_medicine_id')->nullable()->unique();
            $table->unsignedBigInteger('patient_id')->nullable();
            $table->decimal('original_total', 10, 2);
            $table->longText('snapshot_json');
            $table->unsignedBigInteger('cancelled_by');
            $table->string('cancelled_by_name');
            $table->string('reason', 500);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // Do not permit migration rollback to erase the only audit record.
        if (Schema::hasTable('pharmacy_dispensing_cancellations')) {
            $hasRows = \Illuminate\Support\Facades\DB::table('pharmacy_dispensing_cancellations')->exists();
            if ($hasRows) {
                throw new RuntimeException('Cannot delete pharmacy cancellation audit data.');
            }
        }
        Schema::dropIfExists('pharmacy_dispensing_cancellations');
    }
};
