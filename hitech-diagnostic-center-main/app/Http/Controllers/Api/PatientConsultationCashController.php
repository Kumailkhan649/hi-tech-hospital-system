<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Patient;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * STEP 52: Cash received for a patient's consultation.
 * No implicit settlement, no migration, and one atomic invoice/payment transaction.
 * Locks the patient record so retries for the same request key serialize safely.
 */
class PatientConsultationCashController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'patient_id' => ['required', 'integer', 'exists:patients,id'],
            'fee' => ['required', 'numeric', 'decimal:0,2', 'min:0.01', 'max:99999999'],
            'cash_received' => ['required', 'accepted'],
            'receipt_key' => ['required', 'string', 'regex:/^[a-f0-9-]{36}$/i'],
        ]);

        $patientId = (int) $data['patient_id'];
        $feeCents = (int) round(((float) $data['fee']) * 100);
        if ($feeCents <= 0) {
            throw ValidationException::withMessages(['fee' => 'Cash payment must be more than zero.']);
        }

        $receiptKey = 'HCASH-' . strtolower($data['receipt_key']);
        $invoiceNote = 'HITECH consultation cash receipt ref ' . $receiptKey;
        $actorId = (int) $request->user()->id;

        $result = DB::transaction(function () use ($patientId, $feeCents, $receiptKey, $invoiceNote, $actorId) {
            // Lock the patient first. All calls to this endpoint for the same patient
            // serialize, including concurrent repeated submissions from multiple tabs.
            $patient = Patient::query()->whereKey($patientId)->lockForUpdate()->firstOrFail();

            // A payment already recorded with this client request key must never be
            // recorded again, even if the HTTP response was lost to the client.
            $priorPayment = Payment::query()->where('reference_number', $receiptKey)->first();
            if ($priorPayment) {
                $invoice = Invoice::query()->whereKey($priorPayment->invoice_id)->firstOrFail();
                $netCents = (int) round(((float) $invoice->total_amount - (float) $invoice->discount_amount) * 100);
                if ((int) $invoice->patient_id !== $patientId || $netCents !== $feeCents) {
                    abort(409, 'Receipt key belongs to a different invoice. Contact hospital administration.');
                }
                if ($priorPayment->is_refunded) {
                    abort(409, 'This cash receipt has been refunded. Open the original invoice for review.');
                }
                return [$invoice, true];
            }

            // A prior network attempt might have created the invoice but failed
            // before payment. DB transactions make this unlikely, but resume it safely.
            $invoice = Invoice::query()
                ->where('patient_id', $patientId)
                ->where('notes', $invoiceNote)
                ->lockForUpdate()
                ->first();

            if (!$invoice) {
                // First prefer one existing *unpaid* single-item consultation invoice
                // of exactly the same amount. Do not touch old FREE invoices.
                $candidates = Invoice::query()
                    ->where('patient_id', $patientId)
                    ->where('total_amount', $feeCents / 100)
                    ->where('discount_amount', 0)
                    ->whereIn('status', ['unpaid', 'partial'])
                    ->with('items')
                    ->orderByDesc('id')
                    ->limit(50)
                    ->get();

                foreach ($candidates as $candidate) {
                    if ($candidate->items->count() !== 1) continue;
                    $item = $candidate->items->first();
                    if ($item->item_type !== 'consultation') continue;
                    if ((int) round(((float) $item->amount) * 100) !== $feeCents) continue;
                    if ($candidate->status === 'partial' || (float) $candidate->paid_amount > 0) {
                        abort(409, 'A consultation invoice is partially paid. Open that invoice and collect only its remaining balance.');
                    }
                    $invoice = Invoice::query()->whereKey($candidate->id)->lockForUpdate()->firstOrFail();
                    break;
                }
            }

            if (!$invoice) {
                // Prevent a double charge if today's fee was already settled
                // via the usual Cashier/Receptionist billing workflow.
                $todayPaid = Invoice::query()
                    ->where('patient_id', $patientId)
                    ->whereDate('created_at', now()->toDateString())
                    ->where('total_amount', $feeCents / 100)
                    ->where('discount_amount', 0)
                    ->where('status', 'paid')
                    ->with('items')
                    ->orderByDesc('id')
                    ->limit(30)
                    ->get()
                    ->first(function ($candidate) use ($feeCents) {
                        if ($candidate->items->count() !== 1) return false;
                        $item = $candidate->items->first();
                        return $item->item_type === 'consultation'
                            && (int) round(((float) $item->amount) * 100) === $feeCents;
                    });
                if ($todayPaid) {
                    return [$todayPaid, true];
                }

                $invoice = Invoice::create([
                    'patient_id' => $patientId,
                    'total_amount' => $feeCents / 100,
                    'discount_amount' => 0,
                    'notes' => $invoiceNote,
                    'status' => 'unpaid',
                    'created_by' => $actorId,
                ]);
                $invoice->items()->create([
                    'item_type' => 'consultation',
                    'item_id' => null,
                    'description' => 'Consultation Fee',
                    'amount' => $feeCents / 100,
                ]);
            }

            // Do not ever mark a previous zero-value FREE invoice as paid.
            $netCents = (int) round(((float) $invoice->total_amount - (float) $invoice->discount_amount) * 100);
            if ($netCents !== $feeCents || $netCents <= 0) {
                abort(409, 'The saved invoice amount does not match the confirmed cash. Review the invoice.');
            }

            $paidCents = (int) round(((float) $invoice->payments()
                ->where('is_refunded', false)->sum('amount')) * 100);
            if ($paidCents > 0) {
                abort(409, 'This invoice already has payment activity. Open Invoices before collecting more cash.');
            }

            Payment::create([
                'invoice_id' => $invoice->id,
                'amount' => $feeCents / 100,
                'payment_method' => 'cash',
                'reference_number' => $receiptKey,
                'notes' => 'Cash physically received at reception; confirmed in patient receipt screen.',
                'is_refunded' => false,
                'received_by' => $actorId,
            ]);
            $invoice->recalculate();
            return [$invoice->fresh(), false];
        }, 3);

        [$invoice, $reused] = $result;
        $invoice = $invoice->fresh()->load(['items', 'patient', 'payments.receivedBy:id,name']);
        $net = round((float) $invoice->total_amount - (float) $invoice->discount_amount, 2);
        $paid = round((float) $invoice->payments()->where('is_refunded', false)->sum('amount'), 2);
        if ($net <= 0 || $paid < $net || $invoice->status !== 'paid') {
            // Never send an authorized PAID receipt unless the DB confirms settlement.
            return response()->json([
                'message' => 'Invoice is not fully cash-settled. Review it in Invoices.',
            ], 409);
        }
        return response()->json([
            'message' => $reused ? 'Existing cash receipt returned; no new payment.' : 'Cash received and invoice paid.',
            'invoice' => $invoice,
            'reused' => (bool) $reused,
        ]);
    }
}
