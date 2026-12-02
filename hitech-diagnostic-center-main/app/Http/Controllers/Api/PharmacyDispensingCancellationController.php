<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DispensedMedicine;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Medicine;
use App\Models\MedicineStockMovement;
use App\Models\Payment;
use App\Models\PharmacyMedicineCollection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class PharmacyDispensingCancellationController extends Controller
{
    public function destroy(Request $request, DispensedMedicine $dispensedMedicine): JsonResponse
    {
        abort_unless($request->user()?->role?->slug === 'super-admin', 403, 'Only Super Admin can cancel a dispensing record.');

        $data = $request->validate([
            'reason' => ['required', 'string', 'min:10', 'max:500'],
            'stock_return_confirmed' => ['required', 'accepted'],
        ]);
        $reason = trim($data['reason']);
        if (mb_strlen($reason) < 10) {
            throw ValidationException::withMessages(['reason' => ['Provide a meaningful cancellation reason.']]);
        }

        if (!Schema::hasTable('pharmacy_dispensing_cancellations')) {
            return response()->json(['message' => 'Cancellation ledger migration is required before this action can be used. No record changed.'], 503);
        }

        $result = DB::transaction(function () use ($dispensedMedicine, $reason, $request) {
            // Invoice row first: serializes against billing and payment changes.
            $invoiceId = $dispensedMedicine->invoice_id;
            $invoice = $invoiceId
                ? Invoice::query()->lockForUpdate()->findOrFail($invoiceId)
                : null;

            $target = DispensedMedicine::query()->lockForUpdate()->findOrFail($dispensedMedicine->id);
            if ((int) ($target->invoice_id ?? 0) !== (int) ($invoiceId ?? 0)) {
                abort(409, 'Dispensing invoice changed. Refresh and retry.');
            }

            $records = $invoice
                ? DispensedMedicine::query()->where('invoice_id', $invoice->id)->orderBy('id')->lockForUpdate()->get()
                : collect([$target]);

            if ($records->isEmpty()) {
                abort(409, 'No dispensing records found for cancellation.');
            }
            if ($invoice) {
                $this->verifyUnpaidPharmacyInvoice($invoice, $records);
            }

            // Lock medicine rows in stable order; block missing or unreconciled stock.
            $medicines = Medicine::query()
                ->whereIn('id', $records->pluck('medicine_id')->unique()->values()->all())
                ->orderBy('id')->lockForUpdate()->get()->keyBy('id');

            $lines = [];
            foreach ($records as $record) {
                $medicine = $medicines->get((int) $record->medicine_id);
                $qty = (int) $record->quantity_dispensed;
                abort_unless($medicine && $qty > 0, 409, 'Medicine inventory mismatch; cancellation blocked.');

                $issued = MedicineStockMovement::query()
                    ->where('reference_id', $record->id)
                    ->where('medicine_id', $medicine->id)
                    ->where('movement_type', 'dispensed')
                    ->where('quantity_change', -$qty)
                    ->exists();
                abort_unless($issued, 409, 'Original stock deduction could not be verified. Cancellation blocked.');

                $alreadyReversed = MedicineStockMovement::query()
                    ->where('reference_id', $record->id)
                    ->where('medicine_id', $medicine->id)
                    ->where('movement_type', 'dispensing_void')
                    ->exists();
                abort_if($alreadyReversed, 409, 'This stock movement was already reversed.');

                $lines[] = [
                    'dispensing_id' => $record->id,
                    'medicine_id' => $record->medicine_id,
                    'patient_id' => $record->patient_id,
                    'prescription_id' => $record->prescription_id,
                    'quantity' => $qty,
                    'amount' => (string) $record->total_price,
                    'created_at' => (string) $record->created_at,
                ];
            }

            // One immutable ledger entry survives the deletion of active invoice rows.
            $ledger = DB::table('pharmacy_dispensing_cancellations')->insertGetId([
                'invoice_id' => $invoice?->id,
                'invoice_number' => $invoice?->invoice_number,
                'walk_in_checkout_token' => $invoice?->walk_in_checkout_token,
                'dispensed_medicine_id' => $invoice ? null : $target->id,
                'patient_id' => $invoice?->patient_id ?? $target->patient_id,
                'original_total' => $invoice?->total_amount ?? $target->total_price,
                'snapshot_json' => json_encode([
                    'invoice' => $invoice ? $invoice->toArray() : null,
                    'invoice_items' => $invoice
                        ? InvoiceItem::query()->where('invoice_id', $invoice->id)->get()->toArray()
                        : [],
                    'dispensings' => $records->map(fn ($r) => $r->toArray())->all(),
                ], JSON_THROW_ON_ERROR),
                'cancelled_by' => $request->user()->id,
                'cancelled_by_name' => $request->user()->name,
                'reason' => $reason,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($lines as $line) {
                $medicine = $medicines->get((int) $line['medicine_id']);
                $before = (int) $medicine->quantity;
                $after = $before + (int) $line['quantity'];
                abort_if($after > 4294967295, 409, 'Restoring stock would overflow the inventory quantity field.');
                $medicine->quantity = $after;
                $medicine->save();

                MedicineStockMovement::create([
                    'medicine_id' => $medicine->id,
                    'medicine_name' => $medicine->name,
                    'batch_number' => $medicine->batch_number,
                    'movement_type' => 'dispensing_void',
                    'quantity_change' => (int) $line['quantity'],
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'performed_by' => $request->user()->id,
                    'reference_id' => $line['dispensing_id'],
                    'note' => 'Reversal for audit #' . $ledger . ($invoice ? ' invoice ' . $invoice->invoice_number : ''),
                ]);
            }

            // Explicitly remove children first; rollback on any foreign-key conflict.
            foreach ($records as $record) {
                $record->delete();
            }
            if ($invoice) {
                InvoiceItem::query()->where('invoice_id', $invoice->id)->delete();
                $invoice->delete();
            }
            return [
                'cancelled_invoice' => $invoice?->invoice_number,
                'cancelled_count' => count($lines),
                'audit_id' => $ledger,
            ];
        }, 3);

        return response()->json([
            'message' => $result['cancelled_invoice']
                ? 'Unpaid pharmacy invoice cancelled. All its dispensing lines were removed from active views and stock was restored.'
                : 'Unbilled dispensing record cancelled and stock restored.',
            ...$result,
        ]);
    }

    private function verifyUnpaidPharmacyInvoice(Invoice $invoice, $records): void
    {
        abort_unless($invoice->status === 'unpaid' && (float) $invoice->paid_amount < 0.005, 409, 'Paid or partially paid invoices cannot be deleted.');
        abort_if(Payment::query()->where('invoice_id', $invoice->id)->exists(), 409, 'Invoice has payment history. Use the authorized refund workflow.');
        abort_if(PharmacyMedicineCollection::query()->where('invoice_id', $invoice->id)->exists(), 409, 'Medicine handover is recorded; cancellation blocked.');
        abort_if((float) $invoice->discount_amount > 0.005, 409, 'Discounted invoices require manual financial review.');

        $items = InvoiceItem::query()->where('invoice_id', $invoice->id)->orderBy('id')->lockForUpdate()->get();
        abort_if($items->isEmpty() || $items->count() !== $records->count(), 409, 'Invoice line mismatch; cancellation blocked.');
        $recordById = $records->keyBy('id');
        $sum = 0;
        foreach ($items as $item) {
            $record = $recordById->get((int) $item->item_id);
            abort_unless($item->item_type === 'pharmacy' && $record, 409, 'Invoice includes other services; cancellation blocked.');
            abort_if(abs((float) $item->amount - (float) $record->total_price) >= 0.01, 409, 'Invoice line amount mismatch; cancellation blocked.');
            $sum += (float) $item->amount;
        }
        abort_if(abs($sum - (float) $invoice->total_amount) >= 0.01, 409, 'Invoice totals do not reconcile; cancellation blocked.');
    }
}
