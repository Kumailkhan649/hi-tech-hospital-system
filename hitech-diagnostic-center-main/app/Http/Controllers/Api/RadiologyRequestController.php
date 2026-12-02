<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RadiologyRequestResource;
use App\Models\Consultation;
use App\Models\RadiologyRequest;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class RadiologyRequestController extends Controller
{
    private const STATUSES = [
        'pending',
        'scan_in_progress',
        'report_pending',
        'completed',
    ];

    private const SCAN_TYPES = [
        'ct_scan',
        'mri',
        'xray',
        'ultrasound',
        'echo',
        'other',
    ];

private function loadRelations(
        RadiologyRequest $radiologyRequest
    ): RadiologyRequest {
        return $radiologyRequest->load([
            'patient',
            'doctor.user',
            'technician',
            'radiologist',
            'images',
        ]);
    }

private function canAccessRequest(
        User $user,
        RadiologyRequest $radiologyRequest
    ): bool {
        $role = $user->role->slug ?? null;

if ($role === 'super-admin') {
            return true;
        }

if (in_array($role, ['admin', 'manager'], true)) {
            return true;
        }

if ($role === 'doctor') {
            return $user->doctor
                && (int) $radiologyRequest->doctor_id ===
                    (int) $user->doctor->id;
        }

if ($role === 'radiology_technician') {
            return (int) $radiologyRequest->technician_id ===
                (int) $user->id;
        }

if ($role === 'radiologist') {
            return (int) $radiologyRequest->radiologist_id ===
                (int) $user->id;
        }

        return false;
    }

private function hasRole(
        int $userId,
        string $roleSlug
    ): bool {
        return User::query()
            ->whereKey($userId)
            ->whereHas('role', function ($query) use ($roleSlug) {
                $query->where('slug', $roleSlug);
            })
            ->exists();
    }

public function index(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $role = $user->role->slug;

        $query = RadiologyRequest::query()
            ->with([
                'patient',
                'doctor.user',
                'technician',
                'radiologist',
                'images',
            ])
            ->latest();

if ($role === 'doctor') {

            if (!$user->doctor) {
                return response()->json([
                    'message' => 'Doctor profile not found for this user.',
                ], 403);
            }

            $query->where(
                'doctor_id',
                $user->doctor->id
            );
        }

if ($role === 'radiology_technician') {
            $query->where(
                'technician_id',
                $user->id
            );
        }

if ($role === 'radiologist') {
            $query->where(
                'radiologist_id',
                $user->id
            );
        }

if ($request->filled('status')) {

            $statuses = $request->input('status');

            if (!is_array($statuses)) {
                $statuses = [$statuses];
            }

            $invalidStatuses = array_diff(
                $statuses,
                self::STATUSES
            );

            if (!empty($invalidStatuses)) {
                return response()->json([
                    'message' => 'Invalid status filter.',
                    'allowed_statuses' => self::STATUSES,
                ], 422);
            }

            $query->whereIn(
                'status',
                $statuses
            );
        }

if ($request->filled('scan_type')) {

            $scanType = $request->input('scan_type');

            if (!in_array($scanType, self::SCAN_TYPES, true)) {
                return response()->json([
                    'message' => 'Invalid scan type.',
                    'allowed_scan_types' => self::SCAN_TYPES,
                ], 422);
            }

            $query->where(
                'scan_type',
                $scanType
            );
        }

if ($request->filled('patient_id')) {
            $query->where(
                'patient_id',
                $request->integer('patient_id')
            );
        }

if (
            $request->filled('doctor_id') &&
            in_array(
                $role,
                ['super-admin', 'admin', 'manager'],
                true
            )
        ) {
            $query->where(
                'doctor_id',
                $request->integer('doctor_id')
            );
        }

$perPage = min(
            max(
                $request->integer('per_page', 20),
                1
            ),
            100
        );

        return RadiologyRequestResource::collection(
            $query->paginate($perPage)
        );
    }

public function store(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $role = $user->role->slug;

if (!in_array($role, [
            'super-admin',
            'admin',
            'manager',
            'doctor',
        ], true)) {
            return response()->json([
                'message' =>
                    'You are not authorized to create radiology requests.',
            ], 403);
        }

        $validator = Validator::make(
            $request->all(),
            [
                'consultation_id' => [
                    'required',
                    'integer',
                    'exists:consultations,id',
                ],

                'scan_type' => [
                    'required',
                    'string',
                    Rule::in(self::SCAN_TYPES),
                ],
            ]
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

$radiologyRequest = DB::transaction(
            function () use ($request, $user, $role) {

                $consultation = Consultation::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $request->integer('consultation_id')
                    );

if ($role === 'doctor') {

                    if (!$user->doctor) {
                        abort(response()->json([
                            'message' =>
                                'Doctor profile not found for this user.',
                        ], 403));
                    }

                    if (
                        (int) $consultation->doctor_id !==
                        (int) $user->doctor->id
                    ) {
                        abort(response()->json([
                            'message' =>
                                'Forbidden. This consultation does not belong to you.',
                        ], 403));
                    }
                }

$existingRequest = RadiologyRequest::query()
                    ->where(
                        'consultation_id',
                        $consultation->id
                    )
                    ->where(
                        'scan_type',
                        $request->input('scan_type')
                    )
                    ->whereIn(
                        'status',
                        [
                            'pending',
                            'scan_in_progress',
                            'report_pending',
                        ]
                    )
                    ->lockForUpdate()
                    ->first();

                if ($existingRequest) {
                    abort(response()->json([
                        'message' =>
                            'An active radiology request already exists for this consultation and scan type.',
                        'radiology_request_id' =>
                            $existingRequest->id,
                        'status' =>
                            $existingRequest->status,
                    ], 422));
                }

                return RadiologyRequest::create([
                    'consultation_id' =>
                        $consultation->id,

                    'patient_id' =>
                        $consultation->patient_id,

                    'doctor_id' =>
                        $consultation->doctor_id,

                    'scan_type' =>
                        $request->input('scan_type'),

                    'status' =>
                        'pending',

                    'report' =>
                        null,

                    'technician_id' =>
                        null,

                    'radiologist_id' =>
                        null,
                ]);
            }
        );

        return response()->json(
            new RadiologyRequestResource(
                $this->loadRelations($radiologyRequest)
            ),
            201
        );
    }

public function show(
        Request $request,
        RadiologyRequest $radiologyRequest
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        if (
            !$this->canAccessRequest(
                $user,
                $radiologyRequest
            )
        ) {
            return response()->json([
                'message' =>
                    'You are not authorized to view this radiology request.',
            ], 403);
        }

        return new RadiologyRequestResource(
            $this->loadRelations($radiologyRequest)
        );
    }

public function update(
        Request $request,
        RadiologyRequest $radiologyRequest
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $role = $user->role->slug;

if (
            !$this->canAccessRequest(
                $user,
                $radiologyRequest
            )
        ) {
            return response()->json([
                'message' =>
                    'You are not authorized to update this radiology request.',
            ], 403);
        }

$validator = Validator::make(
            $request->all(),
            [
                'status' => [
                    'required',
                    'string',
                    Rule::in(self::STATUSES),
                ],

                'report' => [
                    'nullable',
                    'string',
                    'max:10000',
                ],

                'technician_id' => [
                    'sometimes',
                    'nullable',
                    'integer',
                    'exists:users,id',
                ],

                'radiologist_id' => [
                    'sometimes',
                    'nullable',
                    'integer',
                    'exists:users,id',
                ],
            ]
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

if ($role === 'doctor') {
            return response()->json([
                'message' =>
                    'Doctors can view radiology requests but cannot modify the radiology workflow.',
            ], 403);
        }

return DB::transaction(
            function () use (
                $request,
                $radiologyRequest,
                $user,
                $role
            ) {

                $lockedRequest = RadiologyRequest::query()
                    ->lockForUpdate()
                    ->findOrFail(
                        $radiologyRequest->id
                    );

                $currentStatus =
                    $lockedRequest->status;

                $newStatus =
                    $request->input('status');

if (
                    in_array(
                        $role,
                        ['super-admin', 'admin', 'manager'],
                        true
                    )
                ) {

if ($request->has('technician_id')) {

                        $technicianId =
                            $request->input('technician_id');

                        if ($technicianId === null) {

                            $lockedRequest->technician_id =
                                null;

                        } else {

                            $validTechnician =
                                $this->hasRole(
                                    (int) $technicianId,
                                    'radiology_technician'
                                );

                            if (!$validTechnician) {
                                return response()->json([
                                    'message' =>
                                        'Selected technician is invalid.',
                                ], 422);
                            }

                            $lockedRequest->technician_id =
                                (int) $technicianId;
                        }
                    }

if ($request->has('radiologist_id')) {

                        $radiologistId =
                            $request->input('radiologist_id');

                        if ($radiologistId === null) {

                            $lockedRequest->radiologist_id =
                                null;

                        } else {

                            $validRadiologist =
                                $this->hasRole(
                                    (int) $radiologistId,
                                    'radiologist'
                                );

                            if (!$validRadiologist) {
                                return response()->json([
                                    'message' =>
                                        'Selected radiologist is invalid.',
                                ], 422);
                            }

                            $lockedRequest->radiologist_id =
                                (int) $radiologistId;
                        }
                    }

if ($request->has('report')) {
                        $lockedRequest->report =
                            $request->input('report');
                    }

if ($newStatus === 'completed') {

                        $report =
                            $request->input('report')
                            ?? $lockedRequest->report;

                        if (
                            !is_string($report) ||
                            trim($report) === ''
                        ) {
                            return response()->json([
                                'message' =>
                                    'A radiology report is required before completing the request.',
                            ], 422);
                        }
                    }

                    $lockedRequest->status =
                        $newStatus;

                    $lockedRequest->save();

                    return new RadiologyRequestResource(
                        $this->loadRelations(
                            $lockedRequest->fresh()
                        )
                    );
                }

if ($role === 'radiology_technician') {

if (
                        !$lockedRequest->technician_id ||
                        (int) $lockedRequest->technician_id !==
                        (int) $user->id
                    ) {
                        return response()->json([
                            'message' =>
                                'This radiology request is not assigned to you.',
                        ], 403);
                    }

if (
                        $currentStatus ===
                        'completed'
                    ) {
                        return response()->json([
                            'message' =>
                                'Completed radiology requests cannot be modified.',
                        ], 422);
                    }

$allowedTransitions = [
                        'pending' => [
                            'scan_in_progress',
                        ],

                        'scan_in_progress' => [
                            'report_pending',
                        ],
                    ];

                    $allowedNextStatuses =
                        $allowedTransitions[
                            $currentStatus
                        ] ?? [];

                    if (
                        !in_array(
                            $newStatus,
                            $allowedNextStatuses,
                            true
                        )
                    ) {
                        return response()->json([
                            'message' =>
                                'Invalid radiology workflow transition for technician.',
                            'current_status' =>
                                $currentStatus,
                            'requested_status' =>
                                $newStatus,
                        ], 422);
                    }

if ($request->has('report')) {
                        return response()->json([
                            'message' =>
                                'Radiology technicians cannot modify the radiologist report.',
                        ], 403);
                    }

$lockedRequest->status =
                        $newStatus;

                    $lockedRequest->save();

                    return new RadiologyRequestResource(
                        $this->loadRelations(
                            $lockedRequest->fresh()
                        )
                    );
                }

if ($role === 'radiologist') {

if (
                        !$lockedRequest->radiologist_id ||
                        (int) $lockedRequest->radiologist_id !==
                        (int) $user->id
                    ) {
                        return response()->json([
                            'message' =>
                                'This radiology request is not assigned to you.',
                        ], 403);
                    }

if (
                        $currentStatus !==
                        'report_pending'
                    ) {
                        return response()->json([
                            'message' =>
                                'Radiology request must be in report_pending status before completion.',
                            'current_status' =>
                                $currentStatus,
                        ], 422);
                    }

                    if ($newStatus !== 'completed') {
                        return response()->json([
                            'message' =>
                                'Radiologist can only complete a request from report_pending status.',
                        ], 403);
                    }

$report =
                        $request->input('report')
                        ?? $lockedRequest->report;

                    if (
                        !is_string($report) ||
                        trim($report) === ''
                    ) {
                        return response()->json([
                            'message' =>
                                'A radiology report is required before completing the request.',
                            'errors' => [
                                'report' => [
                                    'Please enter the radiology report.',
                                ],
                            ],
                        ], 422);
                    }

                    $lockedRequest->report =
                        $report;

                    $lockedRequest->status =
                        'completed';

$lockedRequest->radiologist_id =
                        $user->id;

                    $lockedRequest->save();

                    return new RadiologyRequestResource(
                        $this->loadRelations(
                            $lockedRequest->fresh()
                        )
                    );
                }

return response()->json([
                    'message' =>
                        'You are not authorized to update this radiology request.',
                ], 403);
            }
        );
    }
}
