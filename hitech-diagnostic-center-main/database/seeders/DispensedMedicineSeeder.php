<?php

namespace Database\Seeders;

use App\Models\DispensedMedicine;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Database\Seeder;

class DispensedMedicineSeeder extends Seeder
{
    public function run(): void
    {

$pharmacist = User::where(
            'email',
            'pharmacy@hitech.com'
        )->first();

        if (!$pharmacist) {
            $this->command?->warn(
                'Pharmacist user not found.'
            );

            return;
        }

$prescriptions = Prescription::with([
            'medicine',
            'consultation',
        ])
            ->orderBy('id')
            ->get();

        if ($prescriptions->isEmpty()) {
            $this->command?->warn(
                'No prescriptions found. Run PrescriptionSeeder first.'
            );

            return;
        }

foreach ($prescriptions as $index => $prescription) {

            $medicine = $prescription->medicine;

            if (!$medicine) {
                continue;
            }

            $patientId = $prescription->consultation?->patient_id;

            if (!$patientId) {
                continue;
            }

$quantity = match ($index % 3) {
                0 => 10,
                1 => 7,
                default => 5,
            };

if ($medicine->quantity <= 0) {
                continue;
            }

            $quantity = min(
                $quantity,
                $medicine->quantity
            );

$totalPrice = $quantity * $medicine->sale_price;

$existing = DispensedMedicine::where(
                'prescription_id',
                $prescription->id
            )
                ->where(
                    'medicine_id',
                    $medicine->id
                )
                ->first();

            if ($existing) {
                continue;
            }

DispensedMedicine::create([
                'prescription_id' => $prescription->id,
                'medicine_id' => $medicine->id,
                'patient_id' => $patientId,
                'quantity_dispensed' => $quantity,
                'total_price' => $totalPrice,
                'dispensed_by' => $pharmacist->id,
            ]);

$medicine->decrement(
                'quantity',
                $quantity
            );
        }
    }
}