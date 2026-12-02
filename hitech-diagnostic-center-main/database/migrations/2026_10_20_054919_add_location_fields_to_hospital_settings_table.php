
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $columns = [
            'city',
            'province',
            'country',
            'postal_code',
            'website',
        ];

        foreach ($columns as $column) {
            if (!Schema::hasColumn('hospital_settings', $column)) {
                Schema::table('hospital_settings', function (Blueprint $table) use ($column) {
                    $table->string($column, 255)->nullable();
                });
            }
        }
    }

    public function down(): void
    {
        $columns = [
            'city',
            'province',
            'country',
            'postal_code',
            'website',
        ];

        foreach ($columns as $column) {
            if (Schema::hasColumn('hospital_settings', $column)) {
                Schema::table('hospital_settings', function (Blueprint $table) use ($column) {
                    $table->dropColumn($column);
                });
            }
        }
    }
};
