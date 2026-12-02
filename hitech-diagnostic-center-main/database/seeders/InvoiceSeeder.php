<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Patient;
use App\Models\Consultation;
use App\Models\LabRequest;
use App\Models\RadiologyRequest;
use App\Models\User;

class InvoiceSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where(
            'email',
            'admin@hitech.com'
        )->first();

$patients = Patient::orderBy('id')
            ->take(10)
            ->get();

foreach ($patients as $index => $patient) {

$consultation = Consultation::where(
                'patient_id',
                $patient->id
            )
                ->orderBy('id')
                ->first();

$labRequest = LabRequest::where(
                'patient_id',
                $patient->id
            )
                ->orderBy('id')
                ->first();

$radiologyRequest = RadiologyRequest::where(
                'patient_id',
                $patient->id
            )
                ->orderBy('id')
                ->first();

$consultationAmount = 1000;

$labAmount = match ($index % 3) {
                0 => 300,
                1 => 500,
                default => 1000,
            };

$radiologyAmount = match ($index % 3) {
                0 => 200,
                1 => 1000,
                default => 1500,
            };

$totalAmount =
                $consultationAmount +
                $labAmount +
                $radiologyAmount;

$invoice = Invoice::updateOrCreate(
                [
                    'patient_id' => $patient->id,
                ],
                [
                    'total_amount' => $totalAmount,
                    'discount_amount' => 0,
                    'paid_amount' => 0,
                    'status' => 'unpaid',
                    'notes' => 'Consultation and diagnostic services',
                    'created_by' => $admin?->id,
                ]
            );

$invoice->items()->delete();

InvoiceItem::create([
                'invoice_id' => $invoice->id,
                'item_type' => 'consultation',
                'item_id' => $consultation?->id,
                'description' => 'Doctor Consultation',
                'amount' => $consultationAmount,
            ]);

InvoiceItem::create([
                'invoice_id' => $invoice->id,
                'item_type' => 'lab_test',
                'item_id' => $labRequest?->id,
                'description' => $labRequest
                    ? 'Laboratory Test - ' . $labRequest->test_type
                    : 'Laboratory Diagnostic Test',
                'amount' => $labAmount,
            ]);

InvoiceItem::create([
                'invoice_id' => $invoice->id,
                'item_type' => 'radiology',
                'item_id' => $radiologyRequest?->id,
                'description' => $radiologyRequest
                    ? 'Radiology - ' . strtoupper(
                        str_replace(
                            '_',
                            ' ',
                            $radiologyRequest->scan_type
                        )
                    )
                    : 'Radiology Diagnostic Service',
                'amount' => $radiologyAmount,
            ]);

$invoice->recalculate();
        }
    }
}