<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LabResultResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

'lab_request_id' => $this->lab_request_id,

'lab_request' => $this->whenLoaded(
                'labRequest',
                function () {
                    return [
                        'id' => $this->labRequest?->id,
                        'test_type' => $this->labRequest?->test_type,
                        'status' => $this->labRequest?->status,
                    ];
                }
            ),

'result' => $this->result,

'structured_data' => $this->structured_data,

'report_file' => $this->report_file,

'notes' => $this->notes,

'created_by' => $this->whenLoaded('createdBy'),

'verified_by' => $this->whenLoaded('verifiedBy'),

'verified_at' => $this->verified_at,

'created_at' => $this->created_at,

'updated_at' => $this->updated_at,
        ];
    }
}