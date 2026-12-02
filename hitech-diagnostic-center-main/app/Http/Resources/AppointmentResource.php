<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AppointmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

            'patient' => [
                'id' => $this->patient?->id,
                'patient_id' => $this->patient?->patient_id,
                'full_name' => $this->patient?->full_name,
                'phone' => $this->patient?->phone,
            ],

            'doctor' => [
                'id' => $this->doctor?->id,
                'name' => $this->doctor?->user?->name,
            ],

'appointment_date' => $this->appointment_date,
'appointment_time' => $this->appointment_date
    ? \Carbon\Carbon::parse($this->appointment_date)->format('h:i A')
    : null,

            'status' => $this->status,

            'consultation' => $this->whenLoaded('consultation'),

            'created_by' => $this->created_by,

            'created_at' => $this->created_at,
        ];
    }
}