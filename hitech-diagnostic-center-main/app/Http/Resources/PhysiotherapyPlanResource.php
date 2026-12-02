<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PhysiotherapyPlanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [

            'id'=>$this->id,

            'patient'=>$this->whenLoaded('patient'),

            'doctor'=>$this->whenLoaded('doctor'),

            'therapist'=>$this->whenLoaded('therapist'),

            'condition'=>$this->condition,

            'goals'=>$this->goals,

            'total_sessions_planned'=>$this->total_sessions_planned,

            'status'=>$this->status,

            'sessions'=>$this->whenLoaded('sessions'),

            'created_at'=>$this->created_at,

        ];
    }
}