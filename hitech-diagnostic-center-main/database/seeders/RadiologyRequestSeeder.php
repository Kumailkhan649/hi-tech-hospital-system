<?php

namespace Database\Seeders;

use App\Models\Consultation;
use App\Models\RadiologyImage;
use App\Models\RadiologyRequest;
use App\Models\User;
use Illuminate\Database\Seeder;

class RadiologyRequestSeeder extends Seeder
{
    public function run(): void
    {

$radiologyTechnician = User::where(
            'email',
            'radiology.tech@hitech.com'
        )->first();

        $radiologist = User::where(
            'email',
            'radiologist@hitech.com'
        )->first();

        $admin = User::where(
            'email',
            'admin@hitech.com'
        )->first();

$consultations = Consultation::orderBy('id')->get();

        if ($consultations->isEmpty()) {
            $this->command?->warn(
                'No consultations found. Run AppointmentSeeder first.'
            );

            return;
        }

$radiologyData = [
            [
                'scan_type' => 'xray',
                'status' => 'completed',
                'report' => 'Chest X-ray shows no acute cardiopulmonary abnormality.',
            ],

            [
                'scan_type' => 'ultrasound',
                'status' => 'completed',
                'report' => 'Ultrasound examination completed. No significant abnormality detected.',
            ],

            [
                'scan_type' => 'ct_scan',
                'status' => 'report_pending',
                'report' => null,
            ],

            [
                'scan_type' => 'mri',
                'status' => 'scan_in_progress',
                'report' => null,
            ],

            [
                'scan_type' => 'echo',
                'status' => 'pending',
                'report' => null,
            ],

            [
                'scan_type' => 'xray',
                'status' => 'completed',
                'report' => 'X-ray examination completed. No acute bony abnormality identified.',
            ],
        ];

foreach ($consultations as $index => $consultation) {

            $data = $radiologyData[
                $index % count($radiologyData)
            ];

            $radiologyRequest = RadiologyRequest::updateOrCreate(
                [
                    'consultation_id' => $consultation->id,
                    'scan_type' => $data['scan_type'],
                ],
                [
                    'patient_id' => $consultation->patient_id,
                    'doctor_id' => $consultation->doctor_id,
                    'status' => $data['status'],
                    'report' => $data['report'],
                    'technician_id' => $radiologyTechnician?->id,
                    'radiologist_id' => $data['status'] === 'completed'
                        ? $radiologist?->id
                        : null,
                ]
            );

if ($data['status'] === 'completed') {

                RadiologyImage::updateOrCreate(
                    [
                        'radiology_request_id' => $radiologyRequest->id,
                        'file_path' => 'radiology/sample-xray-' . $radiologyRequest->id . '.jpg',
                    ],
                    [
                        'file_type' => 'image/jpeg',
                        'uploaded_by' => $radiologyTechnician?->id
                            ?? $admin?->id,
                    ]
                );
            }
        }
    }
}