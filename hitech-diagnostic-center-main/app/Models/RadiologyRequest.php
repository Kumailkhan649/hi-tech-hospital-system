<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RadiologyRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'consultation_id',
        'patient_id',
        'doctor_id',
        'scan_type',
        'status',
        'report',
        'technician_id',
        'radiologist_id',
    ];

public function consultation()
    {
        return $this->belongsTo(
            Consultation::class,
            'consultation_id'
        );
    }

public function patient()
    {
        return $this->belongsTo(
            Patient::class,
            'patient_id'
        );
    }

public function doctor()
    {
        return $this->belongsTo(
            Doctor::class,
            'doctor_id'
        );
    }

public function technician()
    {
        return $this->belongsTo(
            User::class,
            'technician_id'
        );
    }

public function radiologist()
    {
        return $this->belongsTo(
            User::class,
            'radiologist_id'
        );
    }

public function images()
    {
        return $this->hasMany(
            RadiologyImage::class,
            'radiology_request_id'
        );
    }
}