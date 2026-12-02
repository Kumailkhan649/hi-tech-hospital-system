<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentResource;
use App\Models\Invoice;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{

public function store(Request $request, Invoice $invoice)
    {
        $validator = Validator::make($request->all(), [
            'amount' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
            ],
            'payment_method' => [
                'required',
                'in:cash,card,bank_transfer,insurance,free,reference',
            ],
            'reference_number' => [
                'nullable',
                'string',
                'max:255',
            ],
            'notes' => [
                'nullable',
                'string',
                'max:2000',
            ],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();

        $user = $request->user();
        $method = $data['payment_method'];

        if ($method === 'free') {
            $role = $user?->role?->slug;

            if (!in_array($role, [
                'super-admin',
                'admin',
                'manager',
            ], true)) {
                return response()->json([
                    'message' =>
                        'Only management can authorize a free invoice settlement.',
                ], 403);
            }
        }

        $payment = DB::transaction(function () use (
            $invoice,
            $data,
            $method,
            $user
        ) {

$lockedInvoice = Invoice::query()
                ->lockForUpdate()
                ->findOrFail($invoice->id);

$totalCents = (int) round(
                (float) $lockedInvoice->total_amount * 100
            );

            $discountCents = (int) round(
                (float) $lockedInvoice->discount_amount * 100
            );

            $paidCents = (int) round(
                (float) $lockedInvoice->payments()
                    ->where('is_refunded', false)
                    ->sum('amount') * 100
            );

            $netCents = max(
                0,
                $totalCents - $discountCents
            );

            $dueCents = max(
                0,
                $netCents - $paidCents
            );

            if ($dueCents <= 0) {
                throw ValidationException::withMessages([
                    'amount' =>
                        'This invoice has no remaining balance.',
                ]);
            }

$amountCents = $method === 'free'
                ? $dueCents
                : (int) round(
                    (float) $data['amount'] * 100
                );

            if ($amountCents <= 0) {
                throw ValidationException::withMessages([
                    'amount' =>
                        'Payment amount must be greater than zero.',
                ]);
            }

            if ($amountCents > $dueCents) {
                throw ValidationException::withMessages([
                    'amount' =>
                        'Payment exceeds the remaining balance of PKR ' .
                        number_format($dueCents / 100, 2) . '.',
                ]);
            }

            $payment = Payment::create([
                'invoice_id' => $lockedInvoice->id,
                'amount' => $amountCents / 100,
                'payment_method' => $method,
                'reference_number' =>
                    $data['reference_number'] ?? null,
                'notes' => $data['notes'] ?? null,
                'is_refunded' => false,
                'received_by' => $user->id,
            ]);

$lockedInvoice->recalculate();

if ($method === 'free') {
                $lockedInvoice->update([
                    'status' => 'free',
                ]);
            }

            return $payment;
        }, 3);

        return response()->json([
            'message' => 'Payment recorded successfully.',
            'payment' => new PaymentResource(
                $payment->load('receivedBy')
            ),
            'invoice' => Invoice::findOrFail($invoice->id),
        ], 201);
    }

public function refund(Request $request, Payment $payment)
    {
        $validator = Validator::make($request->all(), [
            'refund_reason' => [
                'required',
                'string',
                'max:1000',
            ],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();

        $refundedPayment = DB::transaction(
            function () use ($payment, $data) {

$invoice = Invoice::query()
                    ->lockForUpdate()
                    ->findOrFail($payment->invoice_id);

                $lockedPayment = Payment::query()
                    ->lockForUpdate()
                    ->findOrFail($payment->id);

                if ($lockedPayment->is_refunded) {
                    throw ValidationException::withMessages([
                        'payment' => 'Payment already refunded.',
                    ]);
                }

                $lockedPayment->update([
                    'is_refunded' => true,
                    'refund_reason' => $data['refund_reason'],
                ]);

                $invoice->recalculate();

                return $lockedPayment;
            },
            3
        );

        return new PaymentResource(
            $refundedPayment->load('receivedBy')
        );
    }

public function dailyReport(Request $request)
    {
        $data = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'method' => [
                'nullable',
                'in:all,cash,card,bank_transfer,insurance,reference',
            ],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $date = $data['date'] ?? now()->toDateString();
        $method = $data['method'] ?? 'all';

        $baseQuery = Payment::query()
            ->whereDate('created_at', $date)
            ->where('is_refunded', false)
            ->where('payment_method', '!=', 'free');

        $methodGroups = (clone $baseQuery)
            ->select('payment_method')
            ->selectRaw('COUNT(*) AS transactions, COALESCE(SUM(amount), 0) AS total_amount')
            ->groupBy('payment_method')
            ->get();

        $byMethod = [];
        $countsByMethod = [];
        $count = 0;
        $collected = 0.0;
        foreach ($methodGroups as $group) {
            $key = (string) $group->payment_method;
            $amount = round((float) $group->total_amount, 2);
            $transactions = (int) $group->transactions;
            $byMethod[$key] = $amount;
            $countsByMethod[$key] = $transactions;
            $count += $transactions;
            $collected += $amount;
        }

        $filteredQuery = clone $baseQuery;
        if ($method !== 'all') {
            $filteredQuery->where('payment_method', $method);
        }

        $page = (clone $filteredQuery)
            ->with([
                'invoice:id,invoice_number,patient_id',
                'invoice.patient:id,full_name',
                'receivedBy:id,name',
            ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->through(static fn (Payment $payment) => [
                'id' => $payment->id,
                'invoice_id' => $payment->invoice_id,
                'invoice_number' => $payment->invoice?->invoice_number,
                'patient_name' => $payment->invoice?->patient?->full_name,
                'received_by' => $payment->receivedBy?->name,
                'payment_method' => $payment->payment_method,
                'amount' => round((float) $payment->amount, 2),
                'reference_number' => $payment->reference_number,
                'created_at' => $payment->created_at?->toIso8601String(),
            ]);

        $filteredTotal = $method === 'all'
            ? round($collected, 2)
            : (float) ($byMethod[$method] ?? 0);

        return response()->json([
            'date' => $date,
            'total_collected' => round($collected, 2),
            'totals_by_method' => $byMethod,
            'transaction_count' => $count,
            'counts_by_method' => $countsByMethod,
            'selected_method' => $method,
            'filtered_total' => round($filteredTotal, 2),
            'filtered_transaction_count' => $method === 'all'
                ? $count
                : (int) ($countsByMethod[$method] ?? 0),
            'transactions' => $page,
            'timezone' => config('app.timezone'),
            'notes' => 'Refunded and free/waived payments are excluded. Historical totals may change when a payment is refunded later.',
        ]);
    }
}
