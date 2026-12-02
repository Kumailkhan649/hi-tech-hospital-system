<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DispensedMedicine;
use App\Models\Invoice;
use App\Models\Medicine;
use App\Models\MedicineStockMovement;
use App\Models\Payment;
use App\Models\Prescription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PharmacyBillController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'patient_id' => ['required', 'integer', 'exists:patients,id'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.medicine_id' => ['required', 'integer', 'distinct', 'exists:medicines,id'],
            'items.*.quantity_dispensed' => ['required', 'integer', 'min:1', 'max:1000000'],
            'items.*.prescription_id' => ['nullable', 'integer', 'exists:prescriptions,id'],
            // HITECH_MANUAL_DISPENSE_PRICE_V1
            'items.*.unit_price' => ['sometimes', 'required', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
        ]);

$invoiceId = DB::transaction(function () use ($request, $data) {
            $items = collect($data['items']);
            $patientId = (int) $data['patient_id'];

$medicines = Medicine::query()
                ->whereIn('id', $items->pluck('medicine_id')->all())
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

$prescriptions = Prescription::query()
                ->with('consultation')
                ->whereIn('id', $items->pluck('prescription_id')->filter()->all())
                ->get()
                ->keyBy('id');

$prepared = [];
            $invoiceTotal = 0.0;

foreach ($items as $index => $item) {
                $medicine = $medicines->get((int) $item['medicine_id']);
                $quantity = (int) $item['quantity_dispensed'];
                $rxId = $item['prescription_id'] ?? null;

if (!$medicine) {
                    throw ValidationException::withMessages([
                        "items.$index.medicine_id" => 'Medicine not found.',
                    ]);
                }

if (
                    $medicine->expiry_date &&
                    $medicine->expiry_date->isBefore(now()->startOfDay())
                ) {
                    throw ValidationException::withMessages([
                        "items.$index.medicine_id" => $medicine->name . ' has expired.',
                    ]);
                }

if ((int) $medicine->quantity < $quantity) {
                    throw ValidationException::withMessages([
                        "items.$index.quantity_dispensed" =>
                            'Insufficient stock for ' . $medicine->name .
                            '. Available: ' . $medicine->quantity . '.',
                    ]);
                }

if ($rxId !== null) {
                    $prescription = $prescriptions->get((int) $rxId);

if (
                        !$prescription ||
                        !$prescription->consultation ||
                        (int) $prescription->consultation->patient_id !== $patientId ||
                        (int) $prescription->medicine_id !== (int) $medicine->id
                    ) {
                        throw ValidationException::withMessages([
                            "items.$index.prescription_id" =>
                                'Prescription does not match the patient and medicine.',
                        ]);
                    }
                }

// HITECH_MANUAL_DISPENSE_PRICE_V1: bill price is validated; inventory price stays unchanged here.
                $unitPrice = array_key_exists('unit_price', $item)
                    ? (float) $item['unit_price']
                    : (float) $medicine->sale_price;
                $lineTotal = round($unitPrice * $quantity, 2);
                if ($lineTotal > 99999999.99 || $invoiceTotal + $lineTotal > 99999999.99) {
                    throw ValidationException::withMessages([
                        "items.$index.unit_price" => 'Invoice total exceeds the allowed range.',
                    ]);
                }

$invoiceTotal = round($invoiceTotal + $lineTotal, 2);

$prepared[] = compact(
                    'medicine',
                    'quantity',
                    'rxId',
                    'lineTotal'
                );
            }

$invoice = Invoice::create([
                'patient_id' => $patientId,
                'total_amount' => $invoiceTotal,
                'discount_amount' => 0,
                'paid_amount' => 0,
                'status' => 'unpaid',
                'notes' => 'Pharmacy dispensing bill',
                'created_by' => $request->user()->id,
            ]);

foreach ($prepared as $item) {
                $medicine = $item['medicine'];
                $quantity = $item['quantity'];
                $before = (int) $medicine->quantity;
                $after = $before - $quantity;

$medicine->decrement('quantity', $quantity);

$record = DispensedMedicine::create([
                    'invoice_id' => $invoice->id,
                    'prescription_id' => $item['rxId'],
                    'medicine_id' => $medicine->id,
                    'patient_id' => $patientId,
                    'quantity_dispensed' => $quantity,
                    'total_price' => $item['lineTotal'],
                    'dispensed_by' => $request->user()->id,
                ]);

$invoice->items()->create([
                    'item_type' => 'pharmacy',
                    'item_id' => $record->id,
                    'description' => $medicine->name,
                    'amount' => $item['lineTotal'],
                ]);

MedicineStockMovement::create([
                    'medicine_id' => $medicine->id,
                    'medicine_name' => $medicine->name,
                    'batch_number' => $medicine->batch_number,
                    'movement_type' => 'dispensed',
                    'quantity_change' => -$quantity,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'performed_by' => $request->user()->id,
                    'reference_id' => $record->id,
                    'note' => 'Pharmacy invoice ' . $invoice->invoice_number,
                ]);
            }

return $invoice->id;
        }, 3);

return response()->json([
            'message' =>
                'Medicines dispensed. Pharmacy bill created; payment is due.',
            'invoice' => $this->bill(Invoice::findOrFail($invoiceId)),
        ], 201);
    }

public function show(Invoice $invoice): JsonResponse
    {
        $this->ensurePharmacyInvoice($invoice);

return response()->json([
            'invoice' => $this->bill($invoice),
        ]);
    }

public function pay(Request $request, Invoice $invoice): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'numeric', 'decimal:0,2', 'min:0.01'],
            'payment_method' => ['required', 'in:cash,card,bank_transfer'],
            'reference_number' => ['nullable', 'string', 'max:255'],
        ]);

DB::transaction(function () use ($request, $invoice, $data) {
            $locked = Invoice::query()
                ->lockForUpdate()
                ->findOrFail($invoice->id);

$this->ensurePharmacyInvoice($locked);

$alreadyPaid = (float) $locked->payments()
                ->where('is_refunded', false)
                ->sum('amount');

$due = round(
                max(
                    0,
                    (float) $locked->total_amount -
                    (float) $locked->discount_amount -
                    $alreadyPaid
                ),
                2
            );

$amount = round((float) $data['amount'], 2);

if ($due < 0.01 || $amount > $due) {
                throw ValidationException::withMessages([
                    'amount' =>
                        'Payment exceeds the remaining balance of PKR ' .
                        number_format($due, 2) . '.',
                ]);
            }

Payment::create([
                'invoice_id' => $locked->id,
                'amount' => $amount,
                'payment_method' => $data['payment_method'],
                'reference_number' => $data['reference_number'] ?? null,
                'is_refunded' => false,
                'received_by' => $request->user()->id,
            ]);

$locked->recalculate();
        }, 3);

return response()->json([
            'message' => 'Received payment recorded successfully.',
            'invoice' => $this->bill($invoice->fresh()),
        ]);
    }

private function ensurePharmacyInvoice(Invoice $invoice): void
    {
        abort_unless(
            DispensedMedicine::query()
                ->where('invoice_id', $invoice->id)
                ->exists(),
            404,
            'Pharmacy bill not found.'
        );
    }

private function bill(Invoice $invoice): array
    {
        $invoice->load([
            'patient:id,patient_id,full_name',
            'createdBy:id,name',
            'items',
            'payments.receivedBy:id,name',
        ]);

$records = DispensedMedicine::query()
            ->where('invoice_id', $invoice->id)
            ->with('medicine:id,name,unit')
            ->get()
            ->keyBy('id');

$lines = $invoice->items
            ->where('item_type', 'pharmacy')
            ->map(function ($item) use ($records) {
                $record = $records->get((int) $item->item_id);

if (!$record) {
                    return null;
                }

$quantity = (int) $record->quantity_dispensed;
                $lineTotal = round((float) $item->amount, 2);

return [
                    'medicine_name' => $item->description,
                    'unit' => $record->medicine?->unit,
                    'quantity' => $quantity,
                    'unit_price' => $quantity > 0
                        ? round($lineTotal / $quantity, 2)
                        : 0,
                    'total' => $lineTotal,
                    'dispensed_medicine_id' => $record->id,
                ];
            })
            ->filter()
            ->values()
            ->all();

$payments = $invoice->payments
            ->where('is_refunded', false)
            ->values();

$paid = round((float) $payments->sum('amount'), 2);

$grandTotal = round(
            max(
                0,
                (float) $invoice->total_amount -
                (float) $invoice->discount_amount
            ),
            2
        );

$due = round(max(0, $grandTotal - $paid), 2);

$status = $due < 0.01
            ? 'paid'
            : ($paid > 0 ? 'partial' : 'unpaid');

return [
            'id' => $invoice->id,
            'invoice_number' => $invoice->invoice_number,
            'created_at' => $invoice->created_at,
            'patient' => $invoice->patient,
            // HITECH_STEP32_SAFE_WALKIN_SALES_V1
            'walk_in_customer_name' => $invoice->walk_in_customer_name,
            'walk_in_customer_phone' => $invoice->walk_in_customer_phone,
            'created_by' => $invoice->createdBy?->name,
            'items' => $lines,
            'subtotal' => round((float) $invoice->total_amount, 2),
            'discount' => round((float) $invoice->discount_amount, 2),
            'grand_total' => $grandTotal,
            'paid_amount' => $paid,
            'balance_due' => $due,
            'status' => $status,
            'payments' => $payments->map(fn ($payment) => [
                'id' => $payment->id,
                'amount' => round((float) $payment->amount, 2),
                'payment_method' => $payment->payment_method,
                'reference_number' => $payment->reference_number,
                'created_at' => $payment->created_at,
                'received_by' => $payment->receivedBy?->name,
            ])->all(),
        ];
    }
}
