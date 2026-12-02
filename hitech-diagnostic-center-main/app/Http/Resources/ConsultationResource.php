<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ConsultationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'=>$this->id,
            'appointment_id'=>$this->appointment_id,
            'patient'=>$this->whenLoaded('patient'),
            'doctor'=>$this->whenLoaded('doctor'),
            'symptoms'=>$this->symptoms,
            'examination_notes'=>$this->examination_notes,
            'diagnosis'=>$this->diagnosis,
            'treatment_plan'=>$this->treatment_plan,
            'notes'=>$this->notes,
            'prescriptions'=>$this->whenLoaded('prescriptions'),
            'created_at'=>$this->created_at,
        ];
    }
}