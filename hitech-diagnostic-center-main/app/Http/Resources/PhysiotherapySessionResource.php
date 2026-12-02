<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PhysiotherapySessionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [

            'id'=>$this->id,

            'plan_id'=>$this->physiotherapy_plan_id,

            'session_date'=>$this->session_date,

            'therapist_notes'=>$this->therapist_notes,

            'progress_notes'=>$this->progress_notes,

            'status'=>$this->status,

            'created_at'=>$this->created_at,

        ];
    }
}