<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DispensedMedicine;
use App\Models\Invoice;
use App\Models\Medicine;
use App\Models\MedicineStockMovement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * HITECH_STEP32_SAFE_WALKIN_SALES_V1
 * Guest OTC sales: no patient registration, no forged patient_id,
 * no use of physician prescription or patient history.
 */
class WalkInPharmacyController extends Controller
{
    public function setOtc(Request $request, Medicine $medicine): JsonResponse
    {
        $data = $request->validate([
            'is_otc' => ['required', 'boolean'],
            'review_confirmed' => ['required', 'accepted'],
        ]);

        $medicine->is_otc = (bool) $data['is_otc'];
        $medicine->save();

        return response()->json([
            'message' => $medicine->is_otc
                ? 'Medicine approved for non-prescription counter sale.'
                : 'Medicine now requires an authorized prescription.',
            'medicine' => $medicine->fresh(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'customer_name' => ['nullable', 'string', 'max:150'],
            'customer_phone' => ['nullable', 'string', 'max:40'],
            'request_token' => ['sometimes', 'required', 'uuid'],
            // STEP38: Keep legacy OTC default; allow documented external prescription.
            'sale_mode' => ['sometimes', 'in:otc,external_rx'],
            'external_prescription' => ['nullable', 'array'],
            'external_prescription.prescriber_name' => ['nullable', 'string', 'max:150'],
            'external_prescription.reference' => ['nullable', 'string', 'max:100'],
            'external_prescription.issued_on' => ['nullable', 'date_format:Y-m-d', 'before_or_equal:today'],
            'external_prescription.verified' => ['nullable', 'boolean'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.medicine_id' => ['required', 'integer', 'distinct', 'exists:medicines,id'],
            'items.*.quantity_dispensed' => ['required', 'integer', 'min:1', 'max:1000000'],
        ]);

        $saleMode = $data['sale_mode'] ?? 'otc';
        $rx = $data['external_prescription'] ?? [];
        if ($saleMode === 'external_rx') {
            if (trim((string) ($data['customer_name'] ?? '')) === '') {
                throw ValidationException::withMessages(['customer_name' => 'Customer name matching the prescription is required.']);
            }
            if (!($rx['verified'] ?? false) ||
                trim((string) ($rx['prescriber_name'] ?? '')) === '' ||
                trim((string) ($rx['reference'] ?? '')) === '' ||
                empty($rx['issued_on'])) {
                throw ValidationException::withMessages([
                    'external_prescription' => 'Verify the original external prescription and record doctor, reference and date before dispensing.',
                ]);
            }
        }

        // HITECH_STEP35_REAL_WALKIN_CHECKOUT: idempotency guards retries and
        // accidental double-clicks. Older clients without a token remain supported.
        $token = (string) ($data['request_token'] ?? Str::uuid());
        $normalizedItems = collect($data['items'])
            ->map(fn ($item) => [
                'medicine_id' => (int) $item['medicine_id'],
                'quantity_dispensed' => (int) $item['quantity_dispensed'],
            ])
            ->sortBy('medicine_id')->values()->all();
        $fingerprintData = [
            'customer_name' => trim((string) ($data['customer_name'] ?? '')),
            'customer_phone' => trim((string) ($data['customer_phone'] ?? '')),
            'items' => $normalizedItems,
        ];
        if ($saleMode === 'external_rx') {
            $fingerprintData['sale_mode'] = $saleMode;
            $fingerprintData['external_prescription'] = [
                'prescriber_name' => trim((string) $rx['prescriber_name']),
                'reference' => trim((string) $rx['reference']),
                'issued_on' => $rx['issued_on'],
                'verified' => true,
            ];
        }
        // Legacy OTC fingerprint is unchanged: old retry tokens remain valid.
        $fingerprint = hash('sha256', json_encode($fingerprintData, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));

        // Preserve walk-in checkout idempotency after a Super Admin cancellation.
        if (\Illuminate\Support\Facades\Schema::hasTable('pharmacy_dispensing_cancellations') &&
            DB::table('pharmacy_dispensing_cancellations')->where('walk_in_checkout_token', $token)->exists()) {
            abort(409, 'This checkout was cancelled. Start a new checkout with a new reference.');
        }

        $existing = Invoice::query()->where('walk_in_checkout_token', $token)->first();
        if ($existing) {
            return $this->checkoutResult($existing, $request, $fingerprint, false);
        }

        try {
            $invoiceId = DB::transaction(function () use ($request, $data, $token, $fingerprint, $saleMode, $rx) {
            $rows = collect($data['items']);
            $medicines = Medicine::query()
                ->whereIn('id', $rows->pluck('medicine_id')->all())
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $prepared = [];
            $sumCents = 0;
            foreach ($rows as $i => $line) {
                $medicine = $medicines->get((int) $line['medicine_id']);
                $qty = (int) $line['quantity_dispensed'];
                if (!$medicine) {
                    throw ValidationException::withMessages(["items.$i.medicine_id" => 'Medicine not found.']);
                }
                if ($saleMode === 'otc' && !(bool) $medicine->is_otc) {
                    throw ValidationException::withMessages(["items.$i.medicine_id" => "{$medicine->name} is not approved for non-prescription dispensing."]);
                }
                if ($medicine->expiry_date && $medicine->expiry_date->isBefore(now()->startOfDay())) {
                    throw ValidationException::withMessages(["items.$i.medicine_id" => "{$medicine->name} has expired."]);
                }
                if ((int) $medicine->quantity < $qty) {
                    throw ValidationException::withMessages(["items.$i.quantity_dispensed" => "Insufficient stock for {$medicine->name}. Available: {$medicine->quantity}."]);
                }
                $unit = (float) $medicine->sale_price;
                if (!is_finite($unit) || $unit < 0 || $unit > 999999.99) {
                    throw ValidationException::withMessages(["items.$i.medicine_id" => 'Invalid saved medicine price.']);
                }
                $cents = (int) round($unit * 100) * $qty;
                if ($cents < 0 || $cents > 9999999999 || $sumCents + $cents > 9999999999) {
                    throw ValidationException::withMessages(["items.$i.quantity_dispensed" => 'Bill total exceeds permitted limits.']);
                }
                $sumCents += $cents;
                $prepared[] = ['medicine' => $medicine, 'qty' => $qty, 'cents' => $cents];
            }

            $customerName = trim((string) ($data['customer_name'] ?? ''));
            $customerPhone = trim((string) ($data['customer_phone'] ?? ''));
            $invoice = Invoice::create([
                'patient_id' => null,
                'walk_in_checkout_token' => $token,
                'walk_in_request_hash' => $fingerprint,
                'walk_in_customer_name' => $customerName ?: 'Walk-in Customer',
                'walk_in_customer_phone' => $customerPhone ?: null,
                'walk_in_sale_mode' => $saleMode,
                'walk_in_prescriber_name' => $saleMode === 'external_rx' ? trim((string) $rx['prescriber_name']) : null,
                'walk_in_prescription_reference' => $saleMode === 'external_rx' ? trim((string) $rx['reference']) : null,
                'walk_in_prescription_date' => $saleMode === 'external_rx' ? $rx['issued_on'] : null,
                'walk_in_prescription_verified_by' => $saleMode === 'external_rx' ? $request->user()->id : null,
                'walk_in_prescription_verified_at' => $saleMode === 'external_rx' ? now() : null,
                'total_amount' => $sumCents / 100,
                'discount_amount' => 0,
                'paid_amount' => 0,
                'status' => 'unpaid',
                'notes' => $saleMode === 'external_rx' ? 'Walk-in pharmacy sale with verified external prescription' : 'Walk-in OTC pharmacy counter sale (no registered patient / no prescription)',
                'created_by' => $request->user()->id,
            ]);

            foreach ($prepared as $line) {
                $medicine = $line['medicine'];
                $qty = $line['qty'];
                $before = (int) $medicine->quantity;
                $medicine->decrement('quantity', $qty);
                $record = DispensedMedicine::create([
                    'invoice_id' => $invoice->id,
                    'prescription_id' => null,
                    'medicine_id' => $medicine->id,
                    'patient_id' => null,
                    'quantity_dispensed' => $qty,
                    'total_price' => $line['cents'] / 100,
                    'dispensed_by' => $request->user()->id,
                ]);
                $invoice->items()->create([
                    'item_type' => 'pharmacy',
                    'item_id' => $record->id,
                    'description' => $medicine->name,
                    'amount' => $line['cents'] / 100,
                ]);
                MedicineStockMovement::create([
                    'medicine_id' => $medicine->id,
                    'medicine_name' => $medicine->name,
                    'batch_number' => $medicine->batch_number,
                    'movement_type' => 'dispensed',
                    'quantity_change' => -$qty,
                    'quantity_before' => $before,
                    'quantity_after' => $before - $qty,
                    'performed_by' => $request->user()->id,
                    'reference_id' => $record->id,
                    'note' => 'Walk-in pharmacy invoice ' . $invoice->invoice_number,
                ]);
            }
            return $invoice->id;
            }, 3);
        } catch (QueryException $exception) {
            // MySQL duplicate unique-token insert means the other request succeeded.
            // Other SQL/database failures must not be treated as a completed sale.
            $duplicate = (int) ($exception->errorInfo[1] ?? 0) === 1062;
            $invoice = $duplicate
                ? Invoice::query()->where('walk_in_checkout_token', $token)->first()
                : null;
            if (!$invoice) {
                throw $exception;
            }
            return $this->checkoutResult($invoice, $request, $fingerprint, false);
        }

        return $this->checkoutResult(Invoice::findOrFail($invoiceId), $request, $fingerprint, true);
    }

    private function checkoutResult(Invoice $invoice, Request $request, string $fingerprint, bool $created): JsonResponse
    {
        if ((int) $invoice->created_by !== (int) $request->user()->id ||
            !hash_equals((string) $invoice->walk_in_request_hash, $fingerprint)) {
            throw ValidationException::withMessages([
                'request_token' => 'Checkout reference already belongs to another sale. Refresh before trying again.',
            ]);
        }
        // Reuse the existing invoice/payment/print flow for a real bill.
        $billResponse = app(PharmacyBillController::class)->show($invoice);
        return response()->json([
            'message' => $created
                ? 'Real walk-in bill created; stock deducted. Record payment only when received.'
                : 'Existing walk-in bill retrieved; stock was NOT deducted again.',
            'already_created' => !$created,
            'invoice' => $billResponse->getData(true)['invoice'],
        ], $created ? 201 : 200);
    }
}
