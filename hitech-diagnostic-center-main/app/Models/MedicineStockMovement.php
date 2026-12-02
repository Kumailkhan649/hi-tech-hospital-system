<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MedicineStockMovement extends Model
{
    protected $fillable = [
        'medicine_id',
        'medicine_name',
        'batch_number',
        'movement_type',
        'quantity_change',
        'quantity_before',
        'quantity_after',
        'performed_by',
        'reference_id',
        'note',
    ];

protected function casts(): array
    {
        return [
            'quantity_change' => 'integer',
            'quantity_before' => 'integer',
            'quantity_after' => 'integer',
            'reference_id' => 'integer',
        ];
    }

public function actor()
    {
        return $this->belongsTo(User::class, 'performed_by');
    }

public function medicine()
    {
        return $this->belongsTo(Medicine::class);
    }
}
