<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PrivatePatientAssignment extends Model
{
    protected $fillable = [
        'appointment_id', 'patient_id', 'service_date',
        'selected_by', 'selected_at', 'removed_by', 'removed_at',
    ];

    protected function casts(): array
    {
        return [
            'service_date' => 'date:Y-m-d',
            'selected_at' => 'datetime',
            'removed_at' => 'datetime',
        ];
    }

    public function appointment()
    {
        return $this->belongsTo(Appointment::class);
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }
}
