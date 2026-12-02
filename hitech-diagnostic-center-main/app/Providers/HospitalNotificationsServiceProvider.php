<?php

namespace App\Providers;

use App\Listeners\HospitalActivityEventListener;
use App\Models\Appointment;
use App\Models\Department;
use App\Models\DoctorSchedule;
use App\Models\HospitalSetting;
use App\Models\PhysiotherapyPlan;
use App\Models\PhysiotherapySession;
use App\Models\User;
use App\Models\Invoice;
use App\Models\LabRequest;
use App\Models\LabResult;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\RadiologyRequest;
use Illuminate\Support\ServiceProvider;

class HospitalNotificationsServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Patient::created(fn (Patient $model) => app(HospitalActivityEventListener::class)->patientCreated($model));
        Appointment::created(fn (Appointment $model) => app(HospitalActivityEventListener::class)->appointmentCreated($model));
        LabRequest::created(fn (LabRequest $model) => app(HospitalActivityEventListener::class)->labRequestCreated($model));
        LabResult::updated(fn (LabResult $model) => app(HospitalActivityEventListener::class)->labResultUpdated($model));
        RadiologyRequest::created(fn (RadiologyRequest $model) => app(HospitalActivityEventListener::class)->radiologyRequestCreated($model));
        Invoice::created(fn (Invoice $model) => app(HospitalActivityEventListener::class)->invoiceCreated($model));
        Payment::created(fn (Payment $model) => app(HospitalActivityEventListener::class)->paymentCreated($model));
        Payment::updated(fn (Payment $model) => app(HospitalActivityEventListener::class)->paymentUpdated($model));
        Patient::updated(fn (Patient $model) => app(HospitalActivityEventListener::class)->patientUpdated($model));
        Appointment::updated(fn (Appointment $model) => app(HospitalActivityEventListener::class)->appointmentUpdated($model));
        LabRequest::updated(fn (LabRequest $model) => app(HospitalActivityEventListener::class)->labRequestUpdated($model));
        RadiologyRequest::updated(fn (RadiologyRequest $model) => app(HospitalActivityEventListener::class)->radiologyRequestUpdated($model));
        Invoice::updated(fn (Invoice $model) => app(HospitalActivityEventListener::class)->invoiceUpdated($model));
        HospitalSetting::created(fn (HospitalSetting $model) => app(HospitalActivityEventListener::class)->hospitalSettingsChanged($model));
        HospitalSetting::updated(fn (HospitalSetting $model) => app(HospitalActivityEventListener::class)->hospitalSettingsChanged($model));
        User::created(fn (User $model) => app(HospitalActivityEventListener::class)->staffCreated($model));
        User::updated(fn (User $model) => app(HospitalActivityEventListener::class)->staffUpdated($model));
        Department::created(fn (Department $model) => app(HospitalActivityEventListener::class)->departmentChanged($model));
        Department::updated(fn (Department $model) => app(HospitalActivityEventListener::class)->departmentChanged($model));
        DoctorSchedule::created(fn (DoctorSchedule $model) => app(HospitalActivityEventListener::class)->doctorScheduleChanged($model));
        DoctorSchedule::updated(fn (DoctorSchedule $model) => app(HospitalActivityEventListener::class)->doctorScheduleChanged($model));
        PhysiotherapyPlan::created(fn (PhysiotherapyPlan $model) => app(HospitalActivityEventListener::class)->physioPlanCreated($model));
        PhysiotherapyPlan::updated(fn (PhysiotherapyPlan $model) => app(HospitalActivityEventListener::class)->physioPlanUpdated($model));
        PhysiotherapySession::created(fn (PhysiotherapySession $model) => app(HospitalActivityEventListener::class)->physioSessionCreated($model));
        PhysiotherapySession::updated(fn (PhysiotherapySession $model) => app(HospitalActivityEventListener::class)->physioSessionUpdated($model));
    }
}