<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PhysiotherapySession extends Model
{
    use HasFactory;

    protected $fillable = [
        'physiotherapy_plan_id',
        'session_date',
        'therapist_notes',
        'progress_notes',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'session_date' => 'datetime',
        ];
    }

    public function plan()
    {
        return $this->belongsTo(PhysiotherapyPlan::class, 'physiotherapy_plan_id');
    }
}