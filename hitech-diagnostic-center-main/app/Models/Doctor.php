<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Doctor extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'qualification',
        'specialization',
        'license_number',
        'experience_years',
        'biography',
        'signature',
        'stamp',
        'consultation_fee',
        'availability_schedule',
    ];

    protected function casts(): array
    {
        return [
            'availability_schedule' => 'array',
            'consultation_fee' => 'decimal:2',
        ];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function schedules()
    {
        return $this->hasMany(DoctorSchedule::class);
    }
}