<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LabResultResource;
use App\Models\LabRequest;
use App\Models\LabResult;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class LabResultController extends Controller
{
    private function role(Request $request): ?string
    {
        return $request->user()?->role?->slug;
    }

    private function canManageResults(Request $request): bool
    {
        return in_array($this->role($request), [
            'super-admin',
            'admin',
            'manager',
            'laboratory_assistant',
        ], true);
    }

    private function canVerifyResults(Request $request): bool
    {
        return in_array($this->role($request), [
            'super-admin',
            'admin',
            'manager',
        ], true);
    }

    private function isSuperAdmin(Request $request): bool
    {
        return $this->role($request) === 'super-admin';
    }

private function structuredRules(): array
    {
        return [
            'structured_data' => [
                'sometimes',
                'nullable',
                'array',
            ],

            'structured_data.version' => [
                'required_with:structured_data',
                'integer',
                'in:1',
            ],

            'structured_data.profile' => [
                'required_with:structured_data',
                'string',
                'in:cbc,lft,kft,lipid_profile,blood_sugar,urine_routine,custom',
            ],

            'structured_data.parameters' => [
                'required_with:structured_data',
                'array',
                'min:1',
                'max:60',
            ],

            'structured_data.parameters.*.key' => [
                'required',
                'string',
                'max:64',
                'regex:/^[a-z][a-z0-9_]*$/',
            ],

            'structured_data.parameters.*.name' => [
                'required',
                'string',
                'max:120',
            ],

            'structured_data.parameters.*.value' => [
                'required',
                'string',
                'max:100',
            ],

            'structured_data.parameters.*.unit' => [
                'nullable',
                'string',
                'max:40',
            ],

            'structured_data.parameters.*.reference_range' => [
                'nullable',
                'string',
                'max:120',
            ],

            'structured_data.parameters.*.flag' => [
                'nullable',
                'in:not_assessed,normal,low,high,critical,abnormal',
            ],
        ];
    }

private function checkStructuredData(
        $validator,
        Request $request,
        bool $updating
    ): void {
        $validator->after(
            function ($validator) use ($request, $updating) {
                if (!$request->exists('structured_data')) {
                    return;
                }

                $data = $request->input('structured_data');

                if ($data === null) {
                    if (
                        $updating &&
                        !$request->filled('result')
                    ) {
                        $validator->errors()->add(
                            'result',
                            'Provide a plain-text result when removing structured data.'
                        );
                    }

                    return;
                }

                if (!is_array($data)) {
                    return;
                }

                if (
                    strlen(
                        (string) json_encode($data)
                    ) > 32768
                ) {
                    $validator->errors()->add(
                        'structured_data',
                        'Structured data exceeds 32 KB.'
                    );
                }

                if (
                    !is_array(
                        $data['parameters'] ?? null
                    )
                ) {
                    return;
                }

                $keys = [];

                foreach (
                    $data['parameters'] as $index => $param
                ) {
                    if (!is_array($param)) {
                        continue;
                    }

                    $key = $param['key'] ?? null;

                    if (is_string($key)) {
                        if (isset($keys[$key])) {
                            $validator->errors()->add(
                                "structured_data.parameters.$index.key",
                                'Parameter keys must be unique.'
                            );
                        }

                        $keys[$key] = true;
                    }

                    $flag =
                        $param['flag'] ?? 'not_assessed';

                    if (
                        $flag !== 'not_assessed' &&
                        blank(
                            $param['reference_range'] ?? null
                        )
                    ) {
                        $validator->errors()->add(
                            "structured_data.parameters.$index.flag",
                            'A laboratory-approved reference range is required before assigning a flag.'
                        );
                    }
                }
            }
        );
    }

private function structuredSummary(
        array $structured
    ): string {
        return collect(
            $structured['parameters']
        )->map(function ($row) {
            $line =
                trim($row['name']) .
                ': ' .
                trim($row['value']);

            $unit = trim(
                $row['unit'] ?? ''
            );

            $reference = trim(
                $row['reference_range'] ?? ''
            );

            $flag =
                $row['flag'] ?? 'not_assessed';

            if ($unit !== '') {
                $line .= ' ' . $unit;
            }

            if ($reference !== '') {
                $line .=
                    ' | Reference: ' . $reference;
            }

            if ($flag !== 'not_assessed') {
                $line .=
                    ' | Flag: ' . strtoupper($flag);
            }

            return $line;
        })->implode("\n");
    }

    private function resultWithRelations(
        LabResult $result
    ): LabResult {
        return $result->load([
            'labRequest.patient',
            'labRequest.doctor.user',
            'createdBy',
            'verifiedBy',
        ]);
    }

public function index(Request $request)
    {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $query = LabResult::with([
            'labRequest',
            'labRequest.patient',
            'labRequest.doctor.user',
            'createdBy',
            'verifiedBy',
        ]);

        if ($this->role($request) === 'doctor') {
            if (!$user->doctor) {
                return response()->json([
                    'message' => 'Doctor profile not found.',
                ], 403);
            }

            $query->whereHas(
                'labRequest',
                function ($q) use ($user) {
                    $q->where(
                        'doctor_id',
                        $user->doctor->id
                    );
                }
            );
        }

        if ($request->filled('lab_request_id')) {
            $query->where(
                'lab_request_id',
                $request->lab_request_id
            );
        }

        return LabResultResource::collection(
            $query->latest()->paginate(20)
        );
    }

public function store(Request $request)
    {
        if (!$this->canManageResults($request)) {
            return response()->json([
                'message' =>
                    'Not authorized to create lab results.',
            ], 403);
        }

        $validator = Validator::make(
            $request->all(),
            [
                'lab_request_id' => [
                    'required',
                    'integer',
                    'exists:lab_requests,id',
                ],

                'result' => [
                    'required_without:structured_data',
                    'string',
                ],

                'report_file' => [
                    'nullable',
                    'string',
                ],

                'notes' => [
                    'nullable',
                    'string',
                ],
            ] + $this->structuredRules()
        );

        $this->checkStructuredData(
            $validator,
            $request,
            false
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $labRequest = LabRequest::findOrFail(
            $request->lab_request_id
        );

        if ($labRequest->status === 'completed') {
            return response()->json([
                'message' =>
                    'This request is already completed.',
            ], 422);
        }

        if ($labRequest->result()->exists()) {
            return response()->json([
                'message' =>
                    'A result already exists for this request.',
            ], 422);
        }

        $result = DB::transaction(
            function () use ($request, $labRequest) {
                $structured = $request->input(
                    'structured_data'
                );

                $result = LabResult::create([
                    'lab_request_id' => $labRequest->id,

                    'result' => is_array($structured)
                        ? $this->structuredSummary(
                            $structured
                        )
                        : $request->input('result'),

                    'structured_data' => $structured,

                    'report_file' =>
                        $request->input('report_file'),

                    'notes' =>
                        $request->input('notes'),

                    'created_by' =>
                        $request->user()->id,
                ]);

                $labRequest->update([
                    'status' => 'processing',

                    'technician_id' =>
                        $request->user()->id,
                ]);

                return $result;
            }
        );

        return response()->json(
            new LabResultResource(
                $this->resultWithRelations($result)
            ),
            201
        );
    }

public function show(
        Request $request,
        LabResult $labResult
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        if ($this->role($request) === 'doctor') {
            if (!$user->doctor) {
                return response()->json([
                    'message' =>
                        'Doctor profile not found.',
                ], 403);
            }

            if (
                !$labResult->labRequest ||
                (int) $labResult
                    ->labRequest
                    ->doctor_id !==
                (int) $user->doctor->id
            ) {
                return response()->json([
                    'message' =>
                        'Not authorized to view this result.',
                ], 403);
            }
        }

        return new LabResultResource(
            $this->resultWithRelations(
                $labResult
            )
        );
    }

public function update(
        Request $request,
        LabResult $labResult
    ) {
        if (!$this->canManageResults($request)) {
            return response()->json([
                'message' =>
                    'Not authorized to update results.',
            ], 403);
        }

        $validator = Validator::make(
            $request->all(),
            [
                'result' => [
                    'sometimes',
                    'required',
                    'string',
                ],

                'report_file' => [
                    'nullable',
                    'string',
                ],

                'notes' => [
                    'nullable',
                    'string',
                ],
            ] + $this->structuredRules()
        );

        $this->checkStructuredData(
            $validator,
            $request,
            true
        );

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        if (
            $labResult->verified_at &&
            !$this->isSuperAdmin($request)
        ) {
            return response()->json([
                'message' =>
                    'Verified results cannot be modified.',
            ], 422);
        }

        $attributes = $request->only([
            'result',
            'report_file',
            'notes',
        ]);

        if ($request->exists('structured_data')) {
            $structured = $request->input(
                'structured_data'
            );

            $attributes['structured_data'] =
                $structured;

            if (is_array($structured)) {
                $attributes['result'] =
                    $this->structuredSummary(
                        $structured
                    );
            }
        } elseif (
            $request->exists('result') &&
            $labResult->structured_data !== null
        ) {

$attributes['structured_data'] = null;
        }

        DB::transaction(
            function () use (
                $labResult,
                $attributes
            ) {
                $wasVerified =
                    $labResult->verified_at !== null;

                $changedClinicalData =
                    array_key_exists(
                        'result',
                        $attributes
                    ) ||
                    array_key_exists(
                        'structured_data',
                        $attributes
                    );

                if (
                    $wasVerified &&
                    $changedClinicalData
                ) {
                    $attributes['verified_at'] = null;
                    $attributes['verified_by'] = null;

                    $labResult
                        ->labRequest()
                        ->update([
                            'status' => 'processing',
                            'approved_by' => null,
                        ]);
                }

                $labResult->update($attributes);
            }
        );

        return new LabResultResource(
            $this->resultWithRelations(
                $labResult->fresh()
            )
        );
    }

public function verify(
        Request $request,
        LabResult $labResult
    ) {
        if (!$this->canVerifyResults($request)) {
            return response()->json([
                'message' =>
                    'Not authorized to verify results.',
            ], 403);
        }

        if ($labResult->verified_at) {
            return response()->json([
                'message' =>
                    'Lab result is already verified.',
            ], 422);
        }

        DB::transaction(
            function () use (
                $request,
                $labResult
            ) {
                $labResult->update([
                    'verified_by' =>
                        $request->user()->id,

                    'verified_at' => now(),
                ]);

                $labResult
                    ->labRequest()
                    ->update([
                        'status' => 'completed',

                        'approved_by' =>
                            $request->user()->id,
                    ]);
            }
        );

        return new LabResultResource(
            $this->resultWithRelations(
                $labResult->fresh()
            )
        );
    }

public function destroy(
        Request $request,
        LabResult $labResult
    ) {
        if (!$this->canManageResults($request)) {
            return response()->json([
                'message' =>
                    'Not authorized to delete results.',
            ], 403);
        }

        if (
            $labResult->verified_at &&
            !$this->isSuperAdmin($request)
        ) {
            return response()->json([
                'message' =>
                    'Verified results cannot be deleted.',
            ], 422);
        }

        DB::transaction(
            function () use ($labResult) {
                $labRequest =
                    $labResult->labRequest;

                $labResult->delete();

                if (
                    $labRequest &&
                    $labRequest->status === 'completed'
                ) {
                    $labRequest->update([
                        'status' => 'processing',
                        'approved_by' => null,
                    ]);
                }
            }
        );

        return response()->json([
            'message' =>
                'Lab result deleted successfully.',
        ]);
    }
}