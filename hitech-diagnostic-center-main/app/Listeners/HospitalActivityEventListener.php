<?php

namespace App\Listeners;

use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Department;
use App\Models\DoctorSchedule;
use App\Models\HospitalSetting;
use App\Models\PhysiotherapyPlan;
use App\Models\PhysiotherapySession;
use App\Models\Invoice;
use App\Models\LabRequest;
use App\Models\LabResult;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\RadiologyRequest;
use App\Models\User;
use App\Notifications\HospitalActivityNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Throwable;

class HospitalActivityEventListener
{
    public function patientCreated(Patient $patient): void
    {
        $this->dispatch(
            ['admin', 'manager', 'receptionist'],
            'Patient registered',
            'Patient record #' . $patient->id . ' was registered.',
            'patient',
            '/patients'
        );
    }

    public function appointmentCreated(Appointment $appointment): void
    {
        $this->dispatch(
            ['admin', 'manager', 'receptionist'],
            'Appointment scheduled',
            'Appointment #' . $appointment->id . ' was scheduled.',
            'appointment',
            '/appointments',
            $appointment->doctor_id
        );
    }

    public function labRequestCreated(LabRequest $labRequest): void
    {
        $this->dispatch(
            ['admin', 'manager', 'laboratory_assistant'],
            'Laboratory request created',
            'Laboratory request #' . $labRequest->id . ' is pending.',
            'laboratory',
            '/lab-requests'
        );
    }

    public function labResultUpdated(LabResult $result): void
    {
        if (!$result->wasChanged('verified_at') || !$result->verified_at) {
            return;
        }

        $this->dispatch(
            ['admin', 'manager'],
            'Laboratory result verified',
            'A laboratory result has been verified.',
            'laboratory',
            '/lab-requests',
            $result->labRequest?->doctor_id
        );
    }

    public function radiologyRequestCreated(RadiologyRequest $radiologyRequest): void
    {
        $this->dispatch(
            ['admin', 'manager', 'radiology_technician', 'radiologist'],
            'Radiology request created',
            'Radiology request #' . $radiologyRequest->id . ' is pending.',
            'radiology',
            '/radiology-requests'
        );
    }

    public function invoiceCreated(Invoice $invoice): void
    {
        $this->dispatch(
            ['admin', 'manager', 'cashier'],
            'Invoice created',
            'Invoice #' . $invoice->id . ' was created.',
            'billing',
            '/invoices'
        );
    }

    public function paymentCreated(Payment $payment): void
    {
        $this->dispatch(
            ['admin', 'manager', 'cashier'],
            'Payment received',
            'A payment was recorded for invoice #' . $payment->invoice_id . '.',
            'payment',
            '/invoices'
        );
    }

    public function paymentUpdated(Payment $payment): void
    {
        if (!$payment->wasChanged('is_refunded') || !$payment->is_refunded) {
            return;
        }

        $this->dispatch(
            ['admin', 'manager'],
            'Payment refunded',
            'A payment refund was recorded for invoice #' . $payment->invoice_id . '.',
            'payment',
            '/invoices'
        );
    }

    public function patientUpdated(Patient $patient): void
    {
        if (!$patient->wasChanged(['full_name', 'phone', 'address', 'blood_group'])) return;
        $this->dispatch(['admin', 'manager', 'receptionist'],
            'Patient details updated', 'Patient record #' . $patient->id . ' was updated.',
            'patient', '/patients');
    }

    public function appointmentUpdated(Appointment $appointment): void
    {
        if (!$appointment->wasChanged(['appointment_date', 'status', 'doctor_id'])) return;
        $this->dispatch(['admin', 'manager', 'receptionist'],
            'Appointment updated', 'Appointment #' . $appointment->id . ' was rescheduled or its status changed.',
            'appointment', '/appointments', $appointment->doctor_id);
    }

    public function labRequestUpdated(LabRequest $request): void
    {
        if (!$request->wasChanged('status')) return;
        $this->dispatch(['admin', 'manager', 'laboratory_assistant'],
            'Laboratory status updated', 'Laboratory request #' . $request->id . ' changed status.',
            'laboratory', '/lab-requests', $request->doctor_id);
    }

    public function radiologyRequestUpdated(RadiologyRequest $request): void
    {
        if (!$request->wasChanged(['status', 'report'])) return;
        $this->dispatch(['admin', 'manager', 'radiology_technician', 'radiologist'],
            'Radiology status updated', 'Radiology request #' . $request->id . ' was updated.',
            'radiology', '/radiology-requests', $request->doctor_id);
    }

    public function invoiceUpdated(Invoice $invoice): void
    {
        if (!$invoice->wasChanged(['total_amount', 'discount_amount'])) return;
        $this->dispatch(['admin', 'manager', 'cashier'],
            'Invoice amount updated', 'Billing details were changed for invoice #' . $invoice->id . '.',
            'billing', '/invoices');
    }

    public function hospitalSettingsChanged(HospitalSetting $setting): void
    {
        if (!auth()->check()) return;
        $this->dispatch(['admin'], 'Hospital settings updated',
            'The hospital configuration was changed by an authorized user.',
            'settings', '/hospital-settings');
    }

    public function staffCreated(User $user): void
    {
        if (!auth()->check()) return;
        $this->dispatch(['admin'], 'Staff account created',
            'A new staff account was created.', 'staff', '/staff');
    }

    public function staffUpdated(User $user): void
    {
        if (!auth()->check() || !$user->wasChanged(['role_id', 'status', 'department_id'])) return;
        $this->dispatch(['admin'], 'Staff access updated',
            'A staff account role, department or status was changed.', 'staff', '/staff');
    }

    public function departmentChanged(Department $department): void
    {
        if (!auth()->check()) return;
        $this->dispatch(['admin', 'manager'], 'Department updated',
            'Hospital department records were changed.', 'settings', '/departments');
    }

    public function doctorScheduleChanged(DoctorSchedule $schedule): void
    {
        if (!auth()->check()) return;
        $this->dispatch(['admin', 'manager'], 'Doctor schedule updated',
            'A doctor schedule was created or changed.', 'appointment', '/appointments', $schedule->doctor_id);
    }

    public function physioPlanCreated(PhysiotherapyPlan $plan): void
    {
        $this->dispatch(['admin', 'manager'], 'Physiotherapy plan created',
            'Treatment plan #' . $plan->id . ' was created.', 'physiotherapy', '/physiotherapy',
            $plan->doctor_id, [(int) $plan->therapist_id]);
    }

    public function physioPlanUpdated(PhysiotherapyPlan $plan): void
    {
        if (!$plan->wasChanged(['status', 'therapist_id'])) return;
        $this->dispatch(['admin', 'manager'], 'Physiotherapy plan updated',
            'Treatment plan #' . $plan->id . ' changed status or therapist.', 'physiotherapy', '/physiotherapy',
            $plan->doctor_id, [(int) $plan->therapist_id]);
    }

    public function physioSessionCreated(PhysiotherapySession $session): void
    {
        $plan = $session->plan;
        if (!$plan) return;
        $this->dispatch(['admin', 'manager'], 'Physiotherapy session scheduled',
            'A treatment session was scheduled for plan #' . $plan->id . '.',
            'physiotherapy', '/physiotherapy', $plan->doctor_id, [(int) $plan->therapist_id]);
    }

    public function physioSessionUpdated(PhysiotherapySession $session): void
    {
        if (!$session->wasChanged('status')) return;
        $plan = $session->plan;
        if (!$plan) return;
        $this->dispatch(['admin', 'manager'], 'Physiotherapy session updated',
            'A treatment session changed status for plan #' . $plan->id . '.',
            'physiotherapy', '/physiotherapy', $plan->doctor_id, [(int) $plan->therapist_id]);
    }

    private function dispatch(
        array $roles,
        string $title,
        string $message,
        string $category,
        string $url,
        ?int $doctorId = null,
        array $additionalUserIds = []
    ): void {
        $roles = array_values(array_unique([...$roles, 'super-admin']));
        $deliver = function () use ($roles, $title, $message, $category, $url, $doctorId, $additionalUserIds): void {
            try {
                $doctorUserId = $doctorId
                    ? Doctor::query()->whereKey($doctorId)->value('user_id')
                    : null;

                $recipients = User::query()
                    ->where('status', 'active')
                    ->where(function (Builder $query) use ($roles, $doctorUserId, $additionalUserIds) {
                        $query->whereHas('role', function (Builder $roleQuery) use ($roles) {
                            $roleQuery->whereIn('slug', $roles);
                        });

                        if ($doctorUserId) {
                            $query->orWhere(function (Builder $doctorQuery) use ($doctorUserId) {
                                $doctorQuery->whereKey($doctorUserId)
                                    ->whereHas('role', function (Builder $roleQuery) {
                                        $roleQuery->where('slug', 'doctor');
                                    });
                            });
                        }
                        $ids = array_values(array_filter(array_map('intval', $additionalUserIds), fn ($id) => $id > 0));
                        if ($ids) {
                            $query->orWhere(function (Builder $target) use ($ids) {
                                $target->whereIn('id', $ids)->whereHas('role', function (Builder $role) {
                                    $role->where('slug', 'physiotherapist');
                                });
                            });
                        }
                    })
                    ->get();

                if ($recipients->isEmpty()) {
                    return;
                }

                Notification::send(
                    $recipients,
                    new HospitalActivityNotification($title, $message, $category, $url)
                );
            } catch (Throwable $exception) {
                Log::warning('Hospital notification delivery failed.', [
                    'category' => $category,
                    'exception' => $exception::class,
                ]);
            }
        };

        try {
            if (DB::transactionLevel() > 0) {
                DB::afterCommit($deliver);
            } else {
                $deliver();
            }
        } catch (Throwable $exception) {
            Log::warning('Hospital notification scheduling failed.', [
                'category' => $category,
                'exception' => $exception::class,
            ]);
        }
    }
}