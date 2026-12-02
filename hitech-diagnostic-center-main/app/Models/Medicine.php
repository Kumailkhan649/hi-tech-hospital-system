<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Medicine extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'brand',
        'manufacturer',
        'category',
        'unit',
        'quantity',
        'purchase_price',
        'sale_price',
        'expiry_date',
        'batch_number',
    ];

    protected function casts(): array
    {
        return [
            'expiry_date' => 'date',
            // HITECH_STEP32_SAFE_WALKIN_SALES_V1
            'is_otc' => 'boolean',
        ];
    }

    public function dispensedRecords()
    {
        return $this->hasMany(DispensedMedicine::class);
    }
    public function prescriptions()
{
    return $this->hasMany(Prescription::class);
}
}