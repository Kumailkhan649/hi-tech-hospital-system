<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DispensedMedicineResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'can_cancel' => $request->user()?->role?->slug === 'super-admin',
            'invoice_id' => $this->invoice_id,
            'medicine_id' => $this->medicine_id,
            'patient_id' => $this->patient_id,
            'prescription_id' => $this->prescription_id,
            'medicine' => $this->whenLoaded('medicine'),
            'patient' => $this->whenLoaded('patient'),
            'quantity_dispensed' => $this->quantity_dispensed,
            'total_price' => $this->total_price,
            'dispensed_by' => $this->whenLoaded('dispensedBy'),
            'dispensedBy' => $this->whenLoaded(
                'dispensedBy',
                fn () => $this->dispensedBy
                    ? [
                        'id' => $this->dispensedBy->id,
                        'name' => $this->dispensedBy->name,
                    ]
                    : null
            ),
            'created_at' => $this->created_at,
        ];
    }
}
