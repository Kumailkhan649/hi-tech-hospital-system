
<?php

use Illuminate\Support\Facades\Route;

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\DoctorController;
use App\Http\Controllers\Api\DoctorScheduleController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\AppointmentController;
use App\Http\Controllers\Api\ConsultationController;
use App\Http\Controllers\Api\PrescriptionController;
use App\Http\Controllers\Api\LabRequestController;
use App\Http\Controllers\Api\LabResultController;
use App\Http\Controllers\Api\RadiologyRequestController;
use App\Http\Controllers\Api\RadiologyImageController;
use App\Http\Controllers\Api\MedicineController;
use App\Http\Controllers\Api\DispensingController;
use App\Http\Controllers\Api\PhysiotherapyPlanController;
use App\Http\Controllers\Api\PhysiotherapySessionController;
use App\Http\Controllers\Api\InvoiceController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\HospitalSettingController;
use App\Http\Controllers\Api\PatientMedicalHistoryController;
use App\Http\Controllers\Api\PatientAllergyController;
use App\Http\Controllers\Api\PatientVitalController;
use App\Http\Controllers\Api\PatientDocumentController;
use App\Http\Controllers\Api\ReportController;

Route::get(
    '/public-hospital-branding',
    [
        \App\Http\Controllers\Api\PublicHospitalBrandingController::class,
        'show',
    ]
);

Route::prefix('auth')->group(function () {

Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:staff-login');

Route::post('/register', [AuthController::class, 'register'])
        ->middleware([
            'auth:sanctum',
            'active.user',
            'role:admin',
        ]);

    Route::middleware([
        'auth:sanctum',
        'active.user',
    ])->group(function () {

        Route::post('/logout', [AuthController::class, 'logout']);

        Route::get('/me', [AuthController::class, 'me']);

    });

});

Route::middleware([
    'auth:sanctum',
    'active.user',
    \App\Http\Middleware\PrivateViewerApiIsolation::class,
])->group(function () {

    Route::get('/notifications', [\App\Http\Controllers\Api\NotificationController::class, 'index']);
    Route::get('/notification-center', [\App\Http\Controllers\Api\SuperAdminNotificationCenterController::class, 'index'])->middleware('role:super-admin');
    Route::get('/notifications/unread-count', [\App\Http\Controllers\Api\NotificationController::class, 'unreadCount']);

    Route::patch(
        '/madison-medicines/review/{id}',
        [\App\Http\Controllers\Api\MadisonMedicineReviewWriteController::class, 'update']
    )->middleware('role:admin,manager');

    Route::delete(
        '/madison-medicines/review/{id}',
        [\App\Http\Controllers\Api\MadisonMedicineReviewWriteController::class, 'destroy']
    )->middleware('role:admin,manager');

    Route::get(
        '/madison-medicines/review',
        [\App\Http\Controllers\Api\MadisonMedicineReviewController::class, 'index']
    )->middleware('role:admin,manager');

    Route::get('/investigation-catalog', [\App\Http\Controllers\Api\InvestigationCatalogController::class, 'index'])
    ->middleware('role:admin,manager,doctor,laboratory_assistant,cashier,receptionist');
    Route::patch('/notifications/{id}/read', [\App\Http\Controllers\Api\NotificationController::class, 'markRead']);
    Route::patch('/notifications/read-all', [\App\Http\Controllers\Api\NotificationController::class, 'markAllRead']);


    // HITECH_PRIVATE_VIEWER_STEP7 - scoped read-only APIs; do not include viewer in existing roles.
    Route::prefix('private-viewer')
        ->middleware('role:private_patient_viewer')
        ->group(function () {
            Route::get('/visits', [\App\Http\Controllers\Api\PrivatePatientViewerController::class, 'visits']);
            Route::get('/visits/{appointment}', [\App\Http\Controllers\Api\PrivatePatientViewerController::class, 'show'])->whereNumber('appointment');
            Route::get('/modules/{module}', [\App\Http\Controllers\Api\PrivatePatientViewerController::class, 'module']);
            Route::get('/daily-report', [\App\Http\Controllers\Api\PrivatePatientViewerController::class, 'dailyReport']);
        });
    // HITECH_PRIVATE_PATIENT_MANAGEMENT_STEP2
    // Admin and Super Admin only; viewer access is deliberately NOT enabled in this step.
    Route::prefix('private-patient-management')
        ->middleware('role:admin')
        ->group(function () {
            Route::get('/visits', [\App\Http\Controllers\Api\PrivatePatientManagementController::class, 'visits']);
            Route::get('/selected', [\App\Http\Controllers\Api\PrivatePatientManagementController::class, 'selected']);
            Route::post('/selections', [\App\Http\Controllers\Api\PrivatePatientManagementController::class, 'store']);
            Route::delete('/selections/{appointment}', [\App\Http\Controllers\Api\PrivatePatientManagementController::class, 'remove']);
        });
Route::apiResource(
        'departments',
        DepartmentController::class
    )->middleware('role:admin,manager');

Route::get(
        '/hospital-settings',
        [HospitalSettingController::class, 'show']
    )->middleware('role:admin,manager');

    Route::put(
        '/hospital-settings',
        [HospitalSettingController::class, 'update']
    )->middleware('role:admin');

    Route::post(
        '/hospital-settings/logo',
        [\App\Http\Controllers\Api\HospitalLogoController::class, 'store']
    )->middleware('role:admin');

    Route::get(
        '/hospital-branding',
        [\App\Http\Controllers\Api\HospitalBrandingController::class, 'show']
    );

Route::apiResource(
        'doctors',
        DoctorController::class
    )
        ->only(['index', 'show'])
        ->middleware('role:admin,manager,receptionist,doctor');

    // HITECH_DOCTOR_PHOTO_V1: authorized hospital users only.
    Route::get('/doctors/{doctor}/photo',
        [\App\Http\Controllers\Api\DoctorPhotoController::class, 'show']);
    Route::post('/doctors/{doctor}/photo',
        [\App\Http\Controllers\Api\DoctorPhotoController::class, 'store']);
    Route::delete('/doctors/{doctor}/photo',
        [\App\Http\Controllers\Api\DoctorPhotoController::class, 'destroy']);

    Route::post(
        '/doctors',
        [DoctorController::class, 'store']
    )->middleware('role:admin');

    Route::apiResource(
        'doctors',
        DoctorController::class
    )
        ->only(['update', 'destroy'])
        ->middleware('role:admin,manager');

Route::get(
        '/doctors/{doctor}/schedules',
        [DoctorScheduleController::class, 'index']
    )->middleware('role:admin,manager,doctor');

    Route::post(
        '/doctors/{doctor}/schedules',
        [DoctorScheduleController::class, 'store']
    )->middleware('role:admin,manager');

    Route::put(
        '/doctor-schedules/{doctorSchedule}',
        [DoctorScheduleController::class, 'update']
    )->middleware('role:admin,manager');
    Route::delete(
        '/doctor-schedules/{doctorSchedule}',
        [DoctorScheduleController::class, 'destroy']
    )->middleware('role:admin,manager');

Route::apiResource(
        'users',
        UserController::class
    )->middleware('role:admin,manager');

Route::get(
        '/staff/directory',
        [\App\Http\Controllers\Api\StaffDirectoryController::class, 'index']
    )->middleware('role:admin,manager');

    Route::post(
        '/staff/directory',
        [\App\Http\Controllers\Api\StaffDirectoryController::class, 'store']
    )->middleware('role:admin,manager');

    Route::patch(
        '/staff/directory/{user}',
        [\App\Http\Controllers\Api\StaffDirectoryController::class, 'update']
    )->middleware('role:admin,manager');

Route::apiResource(
        'patients',
        PatientController::class
    )->middleware('role:admin,manager,receptionist');

Route::prefix('patients/{patient}')->group(function () {

Route::get(
            '/medical-histories',
            [PatientMedicalHistoryController::class, 'index']
        )->middleware('role:admin,manager,receptionist,doctor');

        Route::post(
            '/medical-histories',
            [PatientMedicalHistoryController::class, 'store']
        )->middleware('role:admin,manager,doctor');

        Route::put(
            '/medical-histories/{history}',
            [PatientMedicalHistoryController::class, 'update']
        )->middleware('role:admin,manager,doctor');

        Route::delete(
            '/medical-histories/{history}',
            [PatientMedicalHistoryController::class, 'destroy']
        )->middleware('role:admin,manager');

Route::get(
            '/allergies',
            [PatientAllergyController::class, 'index']
        )->middleware('role:admin,manager,receptionist,doctor');

        Route::post(
            '/allergies',
            [PatientAllergyController::class, 'store']
        )->middleware('role:admin,manager,doctor');

        Route::put(
            '/allergies/{allergy}',
            [PatientAllergyController::class, 'update']
        )->middleware('role:admin,manager,doctor');

        Route::delete(
            '/allergies/{allergy}',
            [PatientAllergyController::class, 'destroy']
        )->middleware('role:admin,manager');

Route::get(
            '/vitals',
            [PatientVitalController::class, 'index']
        )->middleware('role:admin,manager,doctor');

        Route::post(
            '/vitals',
            [PatientVitalController::class, 'store']
        )->middleware('role:admin,manager,doctor');

        Route::put(
            '/vitals/{vital}',
            [PatientVitalController::class, 'update']
        )->middleware('role:admin,manager,doctor');

        Route::delete(
            '/vitals/{vital}',
            [PatientVitalController::class, 'destroy']
        )->middleware('role:admin,manager');

Route::get(
            '/documents',
            [PatientDocumentController::class, 'index']
        )->middleware('role:admin,manager,doctor,receptionist');

        Route::post(
            '/documents',
            [PatientDocumentController::class, 'store']
        )->middleware('role:admin,manager,doctor,receptionist');

        Route::put(
            '/documents/{document}',
            [PatientDocumentController::class, 'update']
        )->middleware('role:admin,manager,doctor');

        Route::delete(
            '/documents/{document}',
            [PatientDocumentController::class, 'destroy']
        )->middleware('role:admin,manager');

    });

Route::apiResource(
        'appointments',
        AppointmentController::class
    )
        ->only([
            'index',
            'store',
            'show',
            'update',
            'destroy',
        ])
        ->middleware('role:admin,manager,receptionist,doctor');

Route::post(
        '/appointments/{appointment}/consultation',
        [ConsultationController::class, 'store']
    )->middleware('role:doctor,admin,manager');

    Route::get(
        '/consultations/{consultation}',
        [ConsultationController::class, 'show']
    )->middleware('role:doctor,admin,manager');

    Route::put(
        '/consultations/{consultation}',
        [ConsultationController::class, 'update']
    )->middleware('role:doctor,admin,manager');

Route::get(
        '/consultations/{consultation}/prescriptions',
        [PrescriptionController::class, 'index']
    )->middleware('role:admin,manager,doctor');

    Route::post(
        '/consultations/{consultation}/prescriptions',
        [PrescriptionController::class, 'store']
    )->middleware('role:admin,manager,doctor');

    Route::put(
        '/prescriptions/{prescription}',
        [PrescriptionController::class, 'update']
    )->middleware('role:admin,manager,doctor');

    Route::delete(
        '/prescriptions/{prescription}',
        [PrescriptionController::class, 'destroy']
    )->middleware('role:admin,manager,doctor');

Route::get(
        '/lab-requests',
        [LabRequestController::class, 'index']
    )->middleware(
        'role:admin,manager,doctor,laboratory_assistant'
    );

    Route::post(
        '/lab-requests',
        [LabRequestController::class, 'store']
    )->middleware('role:admin,manager,doctor');

    Route::get(
        '/lab-requests/{labRequest}',
        [LabRequestController::class, 'show']
    )->middleware(
        'role:admin,manager,doctor,laboratory_assistant'
    );

    Route::put(
        '/lab-requests/{labRequest}',
        [LabRequestController::class, 'update']
    )->middleware(
        'role:admin,manager,laboratory_assistant'
    );

Route::post(
        '/lab-requests/{labRequest}/result',
        [LabResultController::class, 'store']
    )->middleware(
        'role:admin,manager,laboratory_assistant'
    );

    Route::get(
        '/lab-results/{labResult}',
        [LabResultController::class, 'show']
    )->middleware(
        'role:admin,manager,doctor,laboratory_assistant'
    );

    Route::put(
        '/lab-results/{labResult}',
        [LabResultController::class, 'update']
    )->middleware(
        'role:admin,manager,laboratory_assistant'
    );

    Route::post(
        '/lab-results/{labResult}/verify',
        [LabResultController::class, 'verify']
    )->middleware('role:admin,manager');

Route::apiResource(
        'radiology-requests',
        RadiologyRequestController::class
    )
        ->only(['index', 'show'])
        ->middleware(
            'role:admin,manager,doctor,radiology_technician,radiologist'
        );

    Route::apiResource(
        'radiology-requests',
        RadiologyRequestController::class
    )
        ->only(['store'])
        ->middleware('role:admin,manager,doctor');

    Route::apiResource(
        'radiology-requests',
        RadiologyRequestController::class
    )
        ->only(['update'])
        ->middleware(
            'role:admin,manager,radiology_technician,radiologist'
        );

Route::get(
        '/radiology-requests/{radiologyRequest}/images',
        [RadiologyImageController::class, 'index']
    )->middleware(
        'role:admin,manager,doctor,radiology_technician,radiologist'
    );

    Route::post(
        '/radiology-requests/{radiologyRequest}/images',
        [RadiologyImageController::class, 'store']
    )->middleware(
        'role:admin,manager,doctor,radiology_technician,radiologist'
    );

    Route::delete(
        '/radiology-images/{radiologyImage}',
        [RadiologyImageController::class, 'destroy']
    )->middleware('role:admin,manager');

    // HITECH_SOURCE_MEDICINE_ROW_SELECTION_V1
    Route::get(
        '/medicines/source/{sourceId}',
        [MedicineController::class, 'fromOriginalSource']
    )->whereNumber('sourceId')
      ->middleware('role:admin,manager,pharmacist');

    // HITECH_SOURCE_STYLE_EDIT_V2
    Route::get('/medicines/{medicine}/catalog-details', [\App\Http\Controllers\Api\MedicineCatalogDetailsController::class, 'show'])->middleware('role:admin,manager,pharmacist');
    Route::put('/medicines/{medicine}/catalog-details', [\App\Http\Controllers\Api\MedicineCatalogDetailsController::class, 'update'])->middleware('role:admin,manager,pharmacist');
    // HITECH_DISPENSING_SAVED_SETTINGS_V2: only authorized inventory editors.
    Route::patch('/medicines/{medicine}/dispensing-settings',
        [MedicineController::class, 'updateDispensingSettings'])
        ->middleware('role:admin,manager,pharmacist');


Route::apiResource(
        'medicines',
        MedicineController::class
    )->middleware('role:admin,manager,pharmacist');

    Route::post(
        '/medicines/{medicine}/receive-stock',
        [MedicineController::class, 'receiveStock']
    )->middleware('role:admin,manager,pharmacist');

    Route::get(
        '/medicines/{medicine}/stock-history',
        [MedicineController::class, 'history']
    )->middleware('role:admin,manager,pharmacist');

Route::get(
        '/dispensing',
        [DispensingController::class, 'index']
    )->middleware('role:admin,manager,pharmacist');

    Route::post(
        '/dispensing',
        [DispensingController::class, 'store']
    )->middleware('role:admin,manager,pharmacist');

    Route::post(
        '/dispensing/batch',
        [DispensingController::class, 'batch']
    )->middleware('role:admin,manager,pharmacist');

    // HITECH_STEP60B_PHARMACY_CANCEL: super-admin only, with immutable audit snapshot.
    Route::delete('/dispensing/{dispensedMedicine}',
        [\App\Http\Controllers\Api\PharmacyDispensingCancellationController::class, 'destroy'])
        ->whereNumber('dispensedMedicine')
        ->middleware(['role:super-admin', 'throttle:10,1']);

    Route::get(
        '/dispensing/pending-prescriptions',
        [\App\Http\Controllers\Api\PendingDoctorPrescriptionsController::class, 'index']
    )->middleware('role:admin,manager,pharmacist');

    // HITECH_STEP30_REGISTERED_PHARMACY_PATIENTS_V1
    // This is intentionally a narrow pharmacy lookup. It does NOT require a doctor visit/Rx.
    Route::get('/dispensing/registered-patients', [\App\Http\Controllers\Api\PharmacyRegisteredPatientLookupController::class, 'index'])
        ->middleware(['role:admin,manager,pharmacist', 'throttle:60,1']);

    Route::get(
        '/dispensing/patients',
        [\App\Http\Controllers\Api\DispensingLookupController::class, 'patients']
    )->middleware('role:admin,manager,pharmacist');

    Route::get(
        '/dispensing/patients/{patient}/prescriptions',
        [\App\Http\Controllers\Api\DispensingLookupController::class, 'prescriptions']
    )->middleware('role:admin,manager,pharmacist');

Route::post(
        '/dispensing/bills',
        [\App\Http\Controllers\Api\PharmacyBillController::class, 'store']
    )->middleware('role:admin,manager,pharmacist');
    // HITECH_STEP32_SAFE_WALKIN_SALES_V1
    Route::post('/dispensing/walk-in-bills', [\App\Http\Controllers\Api\WalkInPharmacyController::class, 'store'])
        ->middleware('role:admin,manager,pharmacist');

    // OTC classification is security-restricted: pharmacists cannot self-authorize Rx-only stock.
    Route::put('/medicines/{medicine}/otc', [\App\Http\Controllers\Api\WalkInPharmacyController::class, 'setOtc'])
        ->middleware('role:admin,manager');


    Route::get(
        '/dispensing/bills/{invoice}',
        [\App\Http\Controllers\Api\PharmacyBillController::class, 'show']
    )->middleware('role:admin,manager,pharmacist,cashier,receptionist');

        Route::get(
        '/dispensing/bills/{invoice}/collection',
        [\App\Http\Controllers\Api\PharmacyMedicineCollectionController::class, 'show']
    )->middleware('role:admin,manager,pharmacist,cashier,receptionist');

    Route::post(
        '/dispensing/bills/{invoice}/confirm-collection',
        [\App\Http\Controllers\Api\PharmacyMedicineCollectionController::class, 'confirm']
    )->middleware('role:admin,manager,pharmacist');

Route::post(
        '/dispensing/bills/{invoice}/payments',
        [\App\Http\Controllers\Api\PharmacyBillController::class, 'pay']
    )->middleware('role:admin,manager,pharmacist,cashier,receptionist');

Route::apiResource(
        'physiotherapy-plans',
        PhysiotherapyPlanController::class
    )
        ->only([
            'index',
            'store',
            'show',
            'update',
        ])
        ->middleware(
            'role:admin,manager,doctor,physiotherapist'
        );

Route::post(
        '/physiotherapy-plans/{physiotherapyPlan}/sessions',
        [PhysiotherapySessionController::class, 'store']
    )->middleware(
        'role:admin,manager,physiotherapist'
    );

    Route::get(
        '/physiotherapy-sessions/{session}',
        [PhysiotherapySessionController::class, 'show']
    )->middleware(
        'role:admin,manager,physiotherapist'
    );

    Route::put(
        '/physiotherapy-sessions/{session}',
        [PhysiotherapySessionController::class, 'update']
    )->middleware(
        'role:admin,manager,physiotherapist'
    );

Route::get(
        '/physiotherapy/dashboard',
        [\App\Http\Controllers\Api\PhysiotherapyDashboardController::class, 'index']
    )->middleware(
        'role:admin,manager,doctor,physiotherapist'
    );

    Route::get(
        '/physiotherapy/dashboard/patients',
        [\App\Http\Controllers\Api\PhysiotherapyDashboardController::class, 'patients']
    )->middleware(
        'role:admin,manager,doctor,physiotherapist'
    );

    Route::get(
        '/physiotherapy/dashboard/therapists',
        [\App\Http\Controllers\Api\PhysiotherapyDashboardController::class, 'therapists']
    )->middleware(
        'role:admin,manager,doctor,physiotherapist'
    );

    Route::get(
        '/physiotherapy/dashboard/plans/{plan}',
        [\App\Http\Controllers\Api\PhysiotherapyDashboardController::class, 'show']
    )->middleware(
        'role:admin,manager,doctor,physiotherapist'
    );

// HITECH_STEP15B: Least-privilege patient lookup for invoice creation.
// This route must appear before the /invoices/{invoice} resource route.
Route::get('/invoices/patient-lookup', [InvoiceController::class, 'patientLookup'])
    ->middleware(['role:admin,manager,cashier,receptionist', 'throttle:30,1']);

Route::apiResource(
    'invoices',
    InvoiceController::class
)
    ->only([
        'index',
        'store',
        'show',
    ])
    ->middleware('role:admin,manager,cashier,receptionist');

Route::apiResource(
    'invoices',
    InvoiceController::class
)
    ->only(['update'])
    ->middleware('role:admin,manager');

Route::post(
        '/invoices/{invoice}/payments',
        [PaymentController::class, 'store']
    )->middleware('role:admin,manager,cashier,receptionist');

    Route::post(
        '/payments/{payment}/refund',
        [PaymentController::class, 'refund']
    )->middleware('role:admin,manager');

    Route::get(
        '/payments/daily-report',
        [PaymentController::class, 'dailyReport']
    )->middleware('role:admin,manager,cashier,receptionist');


    // HITECH_STEP52_PATIENT_CONSULTATION_CASH: receptionist/cashier/admin only.
    // Atomic invoice + cash payment, verified receipt key prevents double charging.
    Route::post(
        '/patients/consultation-cash-payment',
        [\App\Http\Controllers\Api\PatientConsultationCashController::class, 'store']
    )->middleware('role:admin,manager,cashier,receptionist');
Route::prefix('reports')
        ->middleware('role:admin,manager')
        ->group(function () {

            Route::get(
                '/dashboard',
                [ReportController::class, 'dashboard']
            );

            Route::get(
                '/period-analytics',
                [\App\Http\Controllers\Api\PeriodReportController::class, 'show']
            );
            Route::get(
                '/daily-analytics',
                [\App\Http\Controllers\Api\DailyAnalyticsController::class, 'show']
            );

            Route::get(
                '/patients',
                [ReportController::class, 'patients']
            );

            Route::get(
                '/appointments',
                [ReportController::class, 'appointments']
            );

            Route::get(
                '/revenue',
                [ReportController::class, 'revenue']
            );

            Route::get(
                '/pharmacy',
                [ReportController::class, 'pharmacy']
            );

            Route::get(
                '/laboratory',
                [ReportController::class, 'laboratory']
            );

            Route::get(
                '/radiology',
                [ReportController::class, 'radiology']
            );

        });

});
