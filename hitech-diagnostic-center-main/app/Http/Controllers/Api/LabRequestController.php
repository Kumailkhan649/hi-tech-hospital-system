<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LabRequestResource;
use App\Models\Consultation;
use App\Models\LabRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class LabRequestController extends Controller
{

private function canManageWorkflow(Request $request): bool
    {
        $role = $request->user()->role->slug ?? null;

        return in_array($role, [
            'super-admin',
            'admin',
            'manager',
            'laboratory_assistant',
        ], true);
    }

public function index(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $query = LabRequest::with([
            'patient',
            'doctor.user',
            'technician',
            'approvedBy',
            'result',
        ]);

if (
            $user->role->slug === 'doctor' &&
            $user->doctor
        ) {
            $query->where(
                'doctor_id',
                $user->doctor->id
            );
        }

if ($request->filled('status')) {
            $query->where(
                'status',
                $request->status
            );
        }

if ($request->filled('patient_id')) {
            $query->where(
                'patient_id',
                $request->patient_id
            );
        }

if ($request->filled('test_type')) {
            $query->where(
                'test_type',
                'like',
                '%' . trim($request->test_type) . '%'
            );
        }

        return LabRequestResource::collection(
            $query
                ->latest()
                ->paginate(20)
        );
    }

public function store(Request $request)
    {
        $validator = Validator::make(
            $request->all(),
            [
                'consultation_id' => [
                    'required',
                    'integer',
                    'exists:consultations,id',
                ],

                'test_type' => [
                    'required',
                    'string',
                    'max:255',
                ],
            ]
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

if (!in_array($user->role->slug, [
            'super-admin',
            'doctor',
            'admin',
            'manager',
        ], true)) {
            return response()->json([
                'message' => 'You are not authorized to create a lab request.',
            ], 403);
        }

        $consultation = Consultation::findOrFail(
            $request->consultation_id
        );

if (
            $user->role->slug === 'doctor' &&
            $user->doctor &&
            (int) $consultation->doctor_id !==
            (int) $user->doctor->id
        ) {
            return response()->json([
                'message' => 'You are not authorized to create a lab request for this consultation.',
            ], 403);
        }

$duplicate = LabRequest::where(
            'consultation_id',
            $consultation->id
        )
            ->where(
                'test_type',
                $request->test_type
            )
            ->whereIn('status', [
                'pending',
                'sample_collected',
                'processing',
            ])
            ->exists();

        if ($duplicate) {
            return response()->json([
                'message' => 'An active lab request for this test already exists for this consultation.',
            ], 422);
        }

        $labRequest = LabRequest::create([
            'consultation_id' => $consultation->id,

            'patient_id' => $consultation->patient_id,

            'doctor_id' => $consultation->doctor_id,

            'test_type' => trim($request->test_type),

            'status' => 'pending',

            'result' => null,

            'report_file' => null,

            'technician_id' => null,

            'approved_by' => null,
        ]);

        return response()->json(
            new LabRequestResource(
                $labRequest->load([
                    'patient',
                    'doctor.user',
                    'technician',
                    'approvedBy',
                    'result',
                ])
            ),
            201
        );
    }

public function show(
        Request $request,
        LabRequest $labRequest
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

if (
            $user->role->slug === 'doctor' &&
            $user->doctor &&
            (int) $labRequest->doctor_id !==
            (int) $user->doctor->id
        ) {
            return response()->json([
                'message' => 'You are not authorized to view this lab request.',
            ], 403);
        }

        return new LabRequestResource(
            $labRequest->load([
                'patient',
                'doctor.user',
                'technician',
                'approvedBy',
                'result',
            ])
        );
    }

public function update(
        Request $request,
        LabRequest $labRequest
    ) {
        if (!$this->canManageWorkflow($request)) {
            return response()->json([
                'message' => 'You are not authorized to update this lab request.',
            ], 403);
        }

        $validator = Validator::make(
            $request->all(),
            [
                'status' => [
                    'required',
                    'in:sample_collected,processing',
                ],
            ]
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $newStatus = $request->status;

        $currentStatus = $labRequest->status;

if ($currentStatus === 'completed') {
            return response()->json([
                'message' => 'Completed lab requests cannot be modified.',
            ], 422);
        }

if (
            $newStatus === 'sample_collected' &&
            $currentStatus !== 'pending'
        ) {
            return response()->json([
                'message' => 'Sample can only be collected when the lab request is pending.',
            ], 422);
        }

if (
            $newStatus === 'processing' &&
            $currentStatus !== 'sample_collected'
        ) {
            return response()->json([
                'message' => 'Lab request must have sample_collected status before processing.',
            ], 422);
        }

        $data = [
            'status' => $newStatus,
        ];

if (
            $newStatus === 'sample_collected' ||
            $newStatus === 'processing'
        ) {
            $data['technician_id'] = $request->user()->id;
        }

        $labRequest->update($data);

        return new LabRequestResource(
            $labRequest->fresh()->load([
                'patient',
                'doctor.user',
                'technician',
                'approvedBy',
                'result',
            ])
        );
    }
}
