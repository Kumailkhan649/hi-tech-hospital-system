<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Patient extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'patient_id',
        'full_name',
        'phone',
        'date_of_birth',
        'gender',
        'address',
        'blood_group',
        'emergency_contact_name',
        'emergency_contact_phone',
        'medical_history',
        'registered_by',
    ];

protected function casts(): array
    {
        return [
            'date_of_birth' => 'date',
        ];
    }

protected static function boot()
    {
        parent::boot();

        static::creating(function ($patient) {
            if (empty($patient->patient_id)) {
                $patient->patient_id = self::generatePatientId();
            }
        });
    }

public static function generatePatientId(): string
    {
        $lastPatient = self::withTrashed()
            ->where('patient_id', 'LIKE', 'HTC-%')
            ->whereRaw("patient_id REGEXP '^HTC-[0-9]+$'")
            ->orderByDesc('id')
            ->first();

        $nextNumber = 1;

        if ($lastPatient) {
            $nextNumber = ((int) substr($lastPatient->patient_id, 4)) + 1;
        }

        return 'HTC-' . str_pad($nextNumber, 6, '0', STR_PAD_LEFT);
    }

public function registeredBy()
    {
        return $this->belongsTo(User::class, 'registered_by');
    }

public function medicalHistories()
    {
        return $this->hasMany(PatientMedicalHistory::class);
    }

public function allergies()
    {
        return $this->hasMany(PatientAllergy::class);
    }

public function vitals()
    {
        return $this->hasMany(PatientVital::class);
    }

public function documents()
    {
        return $this->hasMany(PatientDocument::class);
    }

public function appointments()
    {
        return $this->hasMany(Appointment::class);
    }

public function consultations()
    {
        return $this->hasMany(Consultation::class);
    }

public function invoices()
    {
        return $this->hasMany(Invoice::class);
    }
}