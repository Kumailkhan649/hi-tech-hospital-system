<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

class RadiologyImageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

'radiology_request_id' =>
                $this->radiology_request_id,

'file_path' =>
                $this->file_path,

'file_url' =>
                $this->file_path
                    ? Storage::disk('public')->url($this->file_path)
                    : null,

'file_type' =>
                $this->file_type,

'uploaded_by' =>
                $this->uploaded_by,

'uploader' =>
                $this->whenLoaded('uploader'),

'created_at' =>
                $this->created_at,

'updated_at' =>
                $this->updated_at,
        ];
    }
}