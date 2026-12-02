<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RadiologyRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

            'patient' =>
                $this->whenLoaded('patient'),

            'doctor' =>
                $this->whenLoaded('doctor'),

            'consultation_id' =>
                $this->consultation_id,

            'scan_type' =>
                $this->scan_type,

            'status' =>
                $this->status,

            'report' =>
                $this->report,

            'images' =>
                RadiologyImageResource::collection(
                    $this->whenLoaded('images')
                ),

            'technician' =>
                $this->whenLoaded('technician'),

            'radiologist' =>
                $this->whenLoaded('radiologist'),

            'created_at' =>
                $this->created_at,

            'updated_at' =>
                $this->updated_at,
        ];
    }
}