<?php

namespace Database\Seeders;

use App\Models\Consultation;
use App\Models\Medicine;
use App\Models\Prescription;
use Illuminate\Database\Seeder;

class PrescriptionSeeder extends Seeder
{
    public function run(): void
    {

$medicines = Medicine::orderBy('id')
            ->take(10)
            ->get();

if ($medicines->isEmpty()) {
            $this->command?->warn(
                'No medicines found. Run MedicineSeeder first.'
            );

return;
        }

$consultations = Consultation::whereHas(
            'appointment',
            function ($query) {
                $query->where('status', 'completed');
            }
        )
            ->orderBy('id')
            ->get();

if ($consultations->isEmpty()) {
            $this->command?->warn(
                'No completed consultations found.'
            );

return;
        }

$prescriptions = [
            [
                'dosage' => '500 mg',
                'frequency' => 'Twice daily',
                'duration' => '5 days',
                'instructions' => 'Take after meals with sufficient water.',
            ],

[
                'dosage' => '1 tablet',
                'frequency' => 'Once daily',
                'duration' => '7 days',
                'instructions' => 'Take after breakfast.',
            ],

[
                'dosage' => '10 ml',
                'frequency' => 'Three times daily',
                'duration' => '5 days',
                'instructions' => 'Shake well before use.',
            ],

[
                'dosage' => '1 tablet',
                'frequency' => 'At night',
                'duration' => '7 days',
                'instructions' => 'Take after dinner.',
            ],

[
                'dosage' => '500 mg',
                'frequency' => 'Once daily',
                'duration' => '5 days',
                'instructions' => 'Take after food.',
            ],
        ];

foreach ($consultations as $index => $consultation) {

$medicine = $medicines[$index % $medicines->count()];

$prescriptionData =
                $prescriptions[$index % count($prescriptions)];

Prescription::updateOrCreate(
                [
                    'consultation_id' => $consultation->id,
                    'medicine_id' => $medicine->id,
                ],
                [
                    'medicine_name' => $medicine->name,
                    'dosage' => $prescriptionData['dosage'],
                    'frequency' => $prescriptionData['frequency'],
                    'duration' => $prescriptionData['duration'],
                    'instructions' => $prescriptionData['instructions'],
                ]
            );
        }
    }
}