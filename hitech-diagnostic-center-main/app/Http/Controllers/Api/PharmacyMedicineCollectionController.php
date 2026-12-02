<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Doctor;
use App\Models\DispensedMedicine;
use App\Models\Invoice;
use App\Models\PharmacyMedicineCollection;
use App\Models\User;
use App\Notifications\PharmacyWorkflowNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class PharmacyMedicineCollectionController extends Controller
{
    public function show(Request $request, Invoice $invoice): JsonResponse
    {
        $this->ensurePharmacyInvoice($invoice);

        $collection = PharmacyMedicineCollection::query()
            ->where('invoice_id', $invoice->id)
            ->with('confirmedBy:id,name')
            ->first();

        return response()->json([
            'collection' => $this->payload($invoice, $collection),
            'can_confirm' => in_array(
                $request->user()?->role?->slug,
                ['admin', 'manager', 'pharmacist', 'super-admin'],
                true
            ),
        ]);
    }

    public function confirm(Request $request, Invoice $invoice): JsonResponse
    {
        $request->validate([
            'handover_confirmed' => ['required', 'accepted'],
        ]);

        [$collection, $created] = DB::transaction(
            function () use ($request, $invoice) {
                $locked = Invoice::query()
                    ->lockForUpdate()
                    ->findOrFail($invoice->id);

                $this->ensurePharmacyInvoice($locked);

                $mismatch = DispensedMedicine::query()
                    ->where('invoice_id', $locked->id)
                    ->where('patient_id', '!=', $locked->patient_id)
                    ->exists();

                abort_if(
                    $mismatch,
                    422,
                    'Pharmacy bill contains a different patient record.'
                );

                $existing = PharmacyMedicineCollection::query()
                    ->where('invoice_id', $locked->id)
                    ->first();

                if ($existing) {
                    return [$existing, false];
                }

                $record = PharmacyMedicineCollection::create([
                    'invoice_id' => $locked->id,
                    'confirmed_by' => $request->user()->id,
                    'confirmed_at' => now(),
                ]);

                $collectionId = (int) $record->id;

                // Send notifications only after successful commit.
                DB::afterCommit(function () use ($collectionId) {
                    try {
                        $this->sendCollectionNotifications($collectionId);
                    } catch (Throwable $exception) {
                        report($exception);
                    }
                });

                return [$record, true];
            },
            3
        );

        $collection->load('confirmedBy:id,name');

        return response()->json([
            'message' => $created
                ? 'Medicine handover confirmed successfully.'
                : 'Medicine handover already confirmed.',
            'collection' => $this->payload(
                $invoice->fresh(),
                $collection
            ),
        ], $created ? 201 : 200);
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

    private function payload(
        Invoice $invoice,
        ?PharmacyMedicineCollection $collection
    ): array {
        return [
            'invoice_id' => $invoice->id,
            'confirmed' => $collection !== null,
            'confirmed_at' => $collection?->confirmed_at?->toIso8601String(),
            'confirmed_by_id' => $collection?->confirmed_by,
            'confirmed_by_name' => $collection?->confirmedBy?->name,
            'bill_status' => $invoice->status,
        ];
    }

    private function sendCollectionNotifications(int $collectionId): void
    {
        $collection = PharmacyMedicineCollection::with('invoice')
            ->find($collectionId);

        if (!$collection || !$collection->invoice) {
            return;
        }

        $invoice = $collection->invoice;

        $records = DispensedMedicine::with('prescription.consultation')
            ->where('invoice_id', $invoice->id)
            ->whereNotNull('prescription_id')
            ->get();

        $doctorIds = $records
            ->map(fn ($row) => (int) (
                $row->prescription?->consultation?->doctor_id ?? 0
            ))
            ->filter(fn ($id) => $id > 0)
            ->unique();

        $status = strtoupper((string) $invoice->status);

        foreach ($doctorIds as $doctorId) {
            $doctorUser = Doctor::with('user')
                ->find($doctorId)?->user;

            if (!$doctorUser) {
                continue;
            }

            $lines = $records->filter(
                fn ($row) => (int) (
                    $row->prescription?->consultation?->doctor_id ?? 0
                ) === (int) $doctorId
            )->count();

            $this->notifyOnce(
                $doctorUser,
                "collection:invoice:{$invoice->id}:doctor:{$doctorId}",
                'Medicine Collection Confirmed',
                "Patient record #{$invoice->patient_id}: pharmacy confirmed handover of {$lines} prescribed medicine line(s). Bill status: {$status}.",
                '/consultation'
            );
        }

        $admins = User::query()
            ->where('status', 'active')
            ->whereHas(
                'role',
                fn ($query) => $query->where('slug', 'super-admin')
            )
            ->get();

        foreach ($admins as $admin) {
            $this->notifyOnce(
                $admin,
                "collection:invoice:{$invoice->id}:admin",
                'Pharmacy Medicine Handover Confirmed',
                ($invoice->patient_id !== null
                    ? "Patient record #{$invoice->patient_id}: medicine handover confirmed. Bill status: {$status}."
                    : "Walk-in pharmacy invoice {$invoice->invoice_number}: medicine handover confirmed. Bill status: {$status}."),
                '/dashboard'
            );
        }
    }

    private function notifyOnce(
        User $recipient,
        string $eventKey,
        string $title,
        string $message,
        string $url
    ): void {
        if ($recipient->status !== 'active') {
            return;
        }

        try {
            $exists = $recipient->notifications()
                ->where(
                    'data',
                    'like',
                    '%"event_key":"' . $eventKey . '"%'
                )
                ->exists();

            if ($exists) {
                return;
            }

            $recipient->notify(
                new PharmacyWorkflowNotification(
                    $eventKey,
                    $title,
                    $message,
                    'pharmacy',
                    $url
                )
            );
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}