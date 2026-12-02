<?php

namespace App\Providers;

use App\Models\DispensedMedicine;
use App\Models\Doctor;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\User;
use App\Notifications\PharmacyWorkflowNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\ServiceProvider;
use Throwable;

class PharmacyWorkflowNotificationServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Prescription::created(fn (Prescription $record) =>
            $this->committed($record, fn () => $this->prescribed((int) $record->id)));

        DispensedMedicine::created(fn (DispensedMedicine $record) =>
            $this->committed($record, fn () => $this->dispensed((int) $record->id)));

        Payment::created(fn (Payment $record) =>
            $this->committed($record, fn () => $this->paymentChanged((int) $record->id, false)));

        Payment::updated(function (Payment $record): void {
            if ($record->wasChanged('is_refunded') && (bool) $record->is_refunded) {
                $this->committed($record, fn () => $this->paymentChanged((int) $record->id, true));
            }
        });
    }

    private function committed(Model $model, callable $work): void
    {
        try {
            $connection = $model->getConnection();
            $callback = fn () => $this->safely($work);

            if ($connection->transactionLevel() > 0) {
                $connection->afterCommit($callback);
            } else {
                $callback();
            }
        } catch (Throwable $e) {
            report($e);
        }
    }

    private function safely(callable $work): void
    {
        try {
            $work();
        } catch (Throwable $e) {
            report($e);
        }
    }

    private function prescribed(int $id): void
    {
        $rx = Prescription::with(['consultation', 'medicine'])->find($id);

        if (!$rx || !$rx->consultation) return;

        $patientId = (int) $rx->consultation->patient_id;
        $medicine = trim((string) (
            $rx->medicine_name ?: $rx->medicine?->name ?: 'Medicine'
        ));

        $message = "Patient record #{$patientId}: {$medicine} prescribed. Check prescription details before dispensing.";

        $recipients = User::query()
            ->where('status', 'active')
            ->whereHas('role', fn ($q) => $q->whereIn('slug', [
                'pharmacist',
                'pharmacy_assistant',
                'super-admin'
            ]))
            ->get();

        foreach ($recipients as $recipient) {
            $this->notifyOnce(
                $recipient,
                'rx:'.$id,
                'New Prescription',
                $message,
                "/dispensing?patient_record={$patientId}&prescription_id={$id}"
            );
        }
    }

    private function dispensed(int $id): void
    {
        $record = DispensedMedicine::with('prescription.consultation')->find($id);

        $doctorId = (int) (
            $record?->prescription?->consultation?->doctor_id ?? 0
        );

        if (!$record || !$doctorId) return;

        $doctorUser = Doctor::with('user')->find($doctorId)?->user;

        if (!$doctorUser || $doctorUser->role?->slug !== 'doctor' || $doctorUser->status !== 'active') return;

        $invoiceId = (int) ($record->invoice_id ?? 0);

        $eventKey = $invoiceId
            ? "dispense:invoice:{$invoiceId}:doctor:{$doctorId}"
            : "dispense:prescription:{$record->prescription_id}:doctor:{$doctorId}";

        $lines = $invoiceId
            ? DispensedMedicine::where('invoice_id', $invoiceId)
                ->whereHas('prescription.consultation', fn ($q) =>
                    $q->where('doctor_id', $doctorId))
                ->count()
            : 1;

        $message = "Patient record #{$record->patient_id}: {$lines} prescribed medicine line(s) dispensed by pharmacy. Payment is tracked separately.";

        $this->notifyOnce(
            $doctorUser,
            $eventKey,
            'Medicine Dispensed',
            $message,
            '/consultation'
        );
    }

    private function paymentChanged(int $paymentId, bool $refunded): void
    {
        $payment = Payment::with('invoice')->find($paymentId);
        $invoice = $payment?->invoice;

        if (!$invoice) return;

        $records = DispensedMedicine::with('prescription.consultation')
            ->where('invoice_id', $invoice->id)
            ->whereNotNull('prescription_id')
            ->get();

        if ($records->isEmpty()) return;

        $doctorIds = $records
            ->map(fn ($row) => (int) (
                $row->prescription?->consultation?->doctor_id ?? 0
            ))
            ->filter(fn ($id) => $id > 0)
            ->unique();

        $status = strtolower((string) $invoice->status);

        if ($refunded) {
            $title = 'Pharmacy Payment Refunded';
            $message = "Pharmacy bill #{$invoice->id} has a refunded payment. Current bill status: {$status}.";
        } elseif ($status === 'paid' && $payment->payment_method !== 'free') {
            $title = 'Pharmacy Bill Paid';
            $message = "Pharmacy bill #{$invoice->id} has been marked paid after the payment was recorded.";
        } else {
            $title = 'Pharmacy Payment Recorded';
            $message = "Payment entry recorded for pharmacy bill #{$invoice->id}. Current bill status: {$status}; do not treat as fully paid unless status is paid.";
        }

        foreach ($doctorIds as $doctorId) {
            $doctorUser = Doctor::with('user')->find($doctorId)?->user;

            if (!$doctorUser || $doctorUser->role?->slug !== 'doctor' || $doctorUser->status !== 'active') continue;

            $key = ($refunded ? 'pharmacy-refund:' : 'pharmacy-payment:')
                .$paymentId.':doctor:'.$doctorId;

            $this->notifyOnce(
                $doctorUser,
                $key,
                $title,
                $message,
                '/consultation'
            );
        }
    }

    private function notifyOnce(
        User $recipient,
        string $key,
        string $title,
        string $message,
        string $url
    ): void {
        if ($recipient->status !== 'active') return;

        $exists = $recipient->notifications()
            ->where('data', 'like', '%"event_key":"'.$key.'"%')
            ->exists();

        if ($exists) return;

        $recipient->notify(new PharmacyWorkflowNotification(
            $key,
            $title,
            $message,
            'pharmacy',
            $url
        ));
    }
}