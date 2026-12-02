<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientVitalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'temperature' => $this->temperature,
            'blood_pressure' => $this->blood_pressure,
            'heart_rate' => $this->heart_rate,
            'weight' => $this->weight,
            'height' => $this->height,
            'oxygen_level' => $this->oxygen_level,
            'recorded_by' => $this->whenLoaded('recordedBy'),
            'created_at' => $this->created_at,
        ];
    }
}