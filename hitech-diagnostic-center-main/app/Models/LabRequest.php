<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LabRequest extends Model
{
    use HasFactory;

protected $fillable = [

        'consultation_id',
        'patient_id',
        'doctor_id',
        'test_type',
        'status',
        'result',
        'report_file',
        'technician_id',
        'approved_by',

    ];

public function consultation()
    {
        return $this->belongsTo(
            Consultation::class
        );
    }

public function patient()
    {
        return $this->belongsTo(
            Patient::class
        );
    }

public function doctor()
    {
        return $this->belongsTo(
            Doctor::class
        );
    }

public function technician()
    {
        return $this->belongsTo(
            User::class,
            'technician_id'
        );
    }

public function approvedBy()
    {
        return $this->belongsTo(
            User::class,
            'approved_by'
        );
    }

    public function result()
    {
        return $this->hasOne(
            LabResult::class
        );
    }

}