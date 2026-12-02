<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LabRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {

$savedResult = $this->resource->relationLoaded('result')
            ? $this->resource->getRelation('result')
            : null;

        return [
            'id' => $this->id,

            'patient' => $this->whenLoaded('patient'),

            'doctor' => $this->whenLoaded('doctor'),

            'consultation_id' => $this->consultation_id,

            'test_type' => $this->test_type,

            'status' => $this->status,

'result' => $savedResult
                ? new LabResultResource($savedResult)
                : null,

'legacy_result_text' => $this->resource
                ->getRawOriginal('result'),

            'report_file' => $this->report_file,

            'technician' => $this->whenLoaded('technician'),

            'approved_by' => $this->whenLoaded('approvedBy'),

            'created_at' => $this->created_at,
        ];
    }
}