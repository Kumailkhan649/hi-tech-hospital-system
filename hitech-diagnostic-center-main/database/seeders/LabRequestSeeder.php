<?php

namespace Database\Seeders;

use App\Models\Consultation;
use App\Models\LabRequest;
use App\Models\LabResult;
use App\Models\User;
use Illuminate\Database\Seeder;

class LabRequestSeeder extends Seeder
{
    public function run(): void
    {

$technician = User::where(
            'email',
            'lab@hitech.com'
        )->first();

$admin = User::where(
            'email',
            'admin@hitech.com'
        )->first();

$consultations = Consultation::orderBy('id')
            ->get();

        if ($consultations->isEmpty()) {
            $this->command?->warn(
                'No consultations found. Run AppointmentSeeder first.'
            );

            return;
        }

$tests = [
            [
                'test_type' => 'Complete Blood Count (CBC)',
                'status' => 'completed',
                'result' => 'Hemoglobin: 13.8 g/dL, WBC: 7,200 /µL, Platelets: 245,000 /µL. Within normal limits.',
                'notes' => 'CBC completed. Results reviewed and verified.',
            ],

            [
                'test_type' => 'Blood Sugar (Fasting)',
                'status' => 'completed',
                'result' => 'Fasting Blood Glucose: 96 mg/dL. Within normal range.',
                'notes' => 'Fasting sample received and processed.',
            ],

            [
                'test_type' => 'Liver Function Test (LFT)',
                'status' => 'processing',
                'result' => null,
                'notes' => 'Sample processed and awaiting final verification.',
            ],

            [
                'test_type' => 'Kidney Function Test (KFT)',
                'status' => 'sample_collected',
                'result' => null,
                'notes' => 'Sample collected successfully.',
            ],

            [
                'test_type' => 'Urine Routine Examination',
                'status' => 'pending',
                'result' => null,
                'notes' => null,
            ],

            [
                'test_type' => 'Lipid Profile',
                'status' => 'completed',
                'result' => 'Total Cholesterol: 182 mg/dL, HDL: 52 mg/dL, LDL: 108 mg/dL, Triglycerides: 110 mg/dL.',
                'notes' => 'Lipid profile completed and verified.',
            ],
        ];

foreach ($consultations as $index => $consultation) {

            $test = $tests[$index % count($tests)];

            $labRequest = LabRequest::updateOrCreate(
                [
                    'consultation_id' => $consultation->id,
                    'test_type' => $test['test_type'],
                ],
                [
                    'patient_id' => $consultation->patient_id,
                    'doctor_id' => $consultation->doctor_id,
                    'status' => $test['status'],
                    'result' => $test['result'],
                    'report_file' => null,
                    'technician_id' => $technician?->id,
                    'approved_by' => $test['status'] === 'completed'
                        ? $admin?->id
                        : null,
                ]
            );

if ($test['status'] === 'completed') {

                LabResult::updateOrCreate(
                    [
                        'lab_request_id' => $labRequest->id,
                    ],
                    [
                        'result' => $test['result'],
                        'report_file' => null,
                        'notes' => $test['notes'],
                        'created_by' => $technician?->id,
                        'verified_by' => $admin?->id,
                        'verified_at' => now(),
                    ]
                );
            }
        }
    }
}