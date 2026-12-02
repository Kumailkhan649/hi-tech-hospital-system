<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PatientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'patient_id' => $this->patient_id,
            'full_name' => $this->full_name,
            'phone' => $this->phone,
            'date_of_birth' => $this->date_of_birth,
            'gender' => $this->gender,
            'address' => $this->address,
            'blood_group' => $this->blood_group,

            'emergency_contact' => [
                'name' => $this->emergency_contact_name,
                'phone' => $this->emergency_contact_phone,
            ],

            'registered_by' => $this->whenLoaded('registeredBy'),

            'medical_histories' => PatientMedicalHistoryResource::collection(
                $this->whenLoaded('medicalHistories')
            ),

            'allergies' => PatientAllergyResource::collection(
                $this->whenLoaded('allergies')
            ),

            'vitals' => PatientVitalResource::collection(
                $this->whenLoaded('vitals')
            ),

            'documents' => PatientDocumentResource::collection(
                $this->whenLoaded('documents')
            ),

            'created_at' => $this->created_at,
        ];
    }
}