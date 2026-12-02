<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Payment;
use App\Models\Invoice;
use App\Models\User;

class PaymentSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where(
            'email',
            'admin@hitech.com'
        )->first();

$invoices = Invoice::orderBy('id')->get();

foreach ($invoices as $index => $invoice) {

$existingPayment = Payment::where(
                'invoice_id',
                $invoice->id
            )->first();

if ($existingPayment) {
                continue;
            }

if ($index % 4 === 0) {

$paymentAmount = $invoice->total_amount;

} elseif ($index % 4 === 1) {

$paymentAmount = $invoice->total_amount / 2;

} else {

$paymentAmount = $invoice->total_amount;
            }

Payment::create([
                'invoice_id' => $invoice->id,

'amount' => $paymentAmount,

'payment_method' =>
                    $index % 2 === 0
                    ? 'cash'
                    : 'card',

'reference_number' =>
                    'PAY-' . str_pad(
                        $invoice->id,
                        6,
                        '0',
                        STR_PAD_LEFT
                    ),

'notes' =>
                    $paymentAmount < $invoice->total_amount
                    ? 'Partial payment received'
                    : 'Full payment received',

'is_refunded' => false,

'received_by' => $admin?->id,
            ]);

$invoice->recalculate();
        }
    }
}