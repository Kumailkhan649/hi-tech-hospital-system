<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DispensedMedicine extends Model
{
    use HasFactory;

    protected $fillable = [
        'invoice_id',
        'prescription_id',
        'medicine_id',
        'patient_id',
        'quantity_dispensed',
        'total_price',
        'dispensed_by',
    ];

    public function invoice()
    {
        return $this->belongsTo(Invoice::class);
    }

    public function prescription()
    {
        return $this->belongsTo(Prescription::class);
    }

    public function medicine()
    {
        return $this->belongsTo(Medicine::class);
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }

    public function dispensedBy()
    {
        return $this->belongsTo(User::class, 'dispensed_by');
    }
}
