<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoice_number_counters', function (Blueprint $table) {
            $table->string('name')->primary();
            $table->unsignedBigInteger('last_number')->default(0);
        });

        $result = DB::selectOne("
            SELECT COALESCE(
                MAX(CAST(SUBSTRING(invoice_number, 5) AS UNSIGNED)),
                0
            ) AS max_number
            FROM invoices
            WHERE invoice_number REGEXP '^INV-[0-9]+$'
        ");

        $lastNumber = (int) ($result->max_number ?? 0);

        DB::table('invoice_number_counters')->insert([
            'name' => 'invoice',
            'last_number' => $lastNumber,
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_number_counters');
    }
};