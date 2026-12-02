<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Patient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class InvoiceController extends Controller
{
    // HITECH_STEP15B: Name/phone/hospital-number lookup only. No full patient index.
    public function patientLookup(Request $request)
    {
        $data = $request->validate([
            'search' => ['required', 'string', 'min:2', 'max:100'],
        ]);

        $term = trim($data['search']);
        if (mb_strlen($term) < 2) {
            return response()->json([
                'message' => 'Enter at least two characters.',
                'errors' => ['search' => ['Enter at least two characters.']],
            ], 422);
        }

        // Escape SQL LIKE wildcards in search input.
        $term = addcslashes($term, '%_\\');
        $like = '%' . $term . '%';

        $patients = Patient::query()
            ->select(['id', 'full_name', 'patient_id', 'phone'])
            ->where(function ($query) use ($like) {
                $query->where('full_name', 'like', $like)
                    ->orWhere('patient_id', 'like', $like)
                    ->orWhere('phone', 'like', $like);
            })
            ->orderBy('full_name')
            ->limit(20)
            ->get();

        return response()->json(['data' => $patients]);
    }

public function index(Request $request)
    {
        $query = Invoice::query()
            ->with('patient:id,patient_id,full_name');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('patient_id')) {
            $query->where(
                'patient_id',
                $request->integer('patient_id')
            );
        }

        $invoices = $query
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($invoices);
    }

public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'patient_id' => [
                'required',
                'integer',
                'exists:patients,id',
            ],
            'discount_amount' => [
                'nullable',
                'numeric',
                'decimal:0,2',
                'min:0',
            ],
            'notes' => [
                'nullable',
                'string',
                'max:2000',
            ],
            'items' => [
                'required',
                'array',
                'min:1',
                'max:100',
            ],
            'items.*.item_type' => [
                'required',
                'in:consultation,lab_test,radiology,pharmacy,physiotherapy,other',
            ],
            'items.*.item_id' => [
                'nullable',
                'integer',
            ],
            'items.*.description' => [
                'required',
                'string',
                'max:1000',
            ],
            'items.*.amount' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
            ],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();

        $role = $request->user()?->role?->slug;

        $discountCents = (int) round(
            (float) ($data['discount_amount'] ?? 0) * 100
        );

if (
            $discountCents > 0 &&
            !in_array($role, [
                'super-admin',
                'admin',
                'manager',
            ], true)
        ) {
            return response()->json([
                'message' =>
                    'You are not authorized to apply invoice discounts.',
            ], 403);
        }

$totalCents = 0;

        foreach ($data['items'] as $item) {
            $totalCents += (int) round(
                (float) $item['amount'] * 100
            );
        }

        if ($discountCents > $totalCents) {
            throw ValidationException::withMessages([
                'discount_amount' =>
                    'Discount cannot exceed the invoice total.',
            ]);
        }

        $invoice = DB::transaction(function () use (
            $request,
            $data,
            $totalCents,
            $discountCents
        ) {
            $invoice = Invoice::create([
                'patient_id' => $data['patient_id'],
                'total_amount' => $totalCents / 100,
                'discount_amount' => $discountCents / 100,
                'notes' => $data['notes'] ?? null,
                'status' => 'unpaid',
                'created_by' => $request->user()->id,
            ]);

            foreach ($data['items'] as $item) {
                $invoice->items()->create([
                    'item_type' => $item['item_type'],
                    'item_id' => $item['item_id'] ?? null,
                    'description' => $item['description'],
                    'amount' => round(
                        (float) $item['amount'],
                        2
                    ),
                ]);
            }

            return $invoice;
        }, 3);

        return response()->json([
            'message' => 'Invoice created successfully.',
            'invoice' => $invoice->load('items', 'patient'),
        ], 201);
    }

public function show(Invoice $invoice)
    {
        return response()->json([
            'invoice' => $invoice->load([
                'items',
                'patient',
                'payments.receivedBy:id,name',
                'createdBy:id,name',
            ]),
        ]);
    }

public function update(Request $request, Invoice $invoice)
    {
        $role = $request->user()?->role?->slug;

        if (!in_array($role, [
            'super-admin',
            'admin',
            'manager',
        ], true)) {
            return response()->json([
                'message' =>
                    'You are not authorized to modify invoices.',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'discount_amount' => [
                'required',
                'numeric',
                'decimal:0,2',
                'min:0',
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

        $updatedInvoice = DB::transaction(
            function () use ($invoice, $data) {

                $lockedInvoice = Invoice::query()
                    ->lockForUpdate()
                    ->findOrFail($invoice->id);

                $totalCents = (int) round(
                    (float) $lockedInvoice->total_amount * 100
                );

                $discountCents = (int) round(
                    (float) $data['discount_amount'] * 100
                );

                $paidCents = (int) round(
                    (float) $lockedInvoice->payments()
                        ->where('is_refunded', false)
                        ->sum('amount') * 100
                );

                if ($discountCents > $totalCents) {
                    throw ValidationException::withMessages([
                        'discount_amount' =>
                            'Discount cannot exceed the invoice total.',
                    ]);
                }

                if (
                    ($totalCents - $discountCents) <
                    $paidCents
                ) {
                    throw ValidationException::withMessages([
                        'discount_amount' =>
                            'Discount would reduce the invoice balance below payments already received.',
                    ]);
                }

                $updates = [
                    'discount_amount' => $discountCents / 100,
                ];

                if (array_key_exists('notes', $data)) {
                    $updates['notes'] = $data['notes'];
                }

                $lockedInvoice->update($updates);

                $lockedInvoice->recalculate();

                return $lockedInvoice->fresh();
            },
            3
        );

        return response()->json([
            'message' => 'Invoice updated successfully.',
            'invoice' => $updatedInvoice,
        ]);
    }
}
