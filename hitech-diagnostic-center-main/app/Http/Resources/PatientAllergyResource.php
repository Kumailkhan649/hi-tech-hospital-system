<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientAllergyResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'allergy_name' => $this->allergy_name,
            'reaction' => $this->reaction,
            'severity' => $this->severity,
            'notes' => $this->notes,
            'created_by' => $this->whenLoaded('createdBy'),
            'created_at' => $this->created_at,
        ];
    }
}