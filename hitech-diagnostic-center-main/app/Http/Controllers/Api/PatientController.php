<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientResource;
use App\Models\Patient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PatientController extends Controller
{
    public function index(Request $request)
    {
        $query = Patient::query();

        if ($request->filled('search')) {
            $search = strtolower($request->search);

            $query->where(function ($q) use ($search) {
                $q->whereRaw(
                    'LOWER(full_name) LIKE ?',
                    ["%{$search}%"]
                )
                ->orWhere(
                    'phone',
                    'like',
                    "%{$search}%"
                )
                ->orWhereRaw(
                    'LOWER(patient_id) LIKE ?',
                    ["%{$search}%"]
                );
            });
        }

        // HITECH_STANDARD_BLOOD_GROUP_FILTER_V1
        // Standard eight ABO/Rh blood groups only; do not modify old patient data.
        if ($request->filled('blood_group')) {
            $bloodGroup = strtoupper(trim((string) $request->query('blood_group')));
            $allowedGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

            if (!in_array($bloodGroup, $allowedGroups, true)) {
                return response()->json([
                    'message' => 'Invalid blood group filter.',
                ], 422);
            }

            $query->whereRaw('UPPER(TRIM(blood_group)) = ?', [$bloodGroup]);
        }

        $patients = $query
            ->orderByDesc('created_at')
            ->paginate(20);

        return PatientResource::collection($patients);
    }

public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [

            'full_name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'date_of_birth' => 'nullable|date',
            'gender' => 'nullable|in:male,female,other',
            'address' => 'nullable|string',
            'blood_group' => 'nullable|string|max:10',
            'emergency_contact_name' => 'nullable|string|max:255',
            'emergency_contact_phone' => 'nullable|string|max:20',
            'medical_history' => 'nullable|string',

        ]);

if ($validator->fails()) {

            return response()->json([

                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()

            ],422);

        }

$patient = Patient::create([

            ...$validator->validated(),

            'registered_by' => $request->user()->id

        ]);

return response()->json([

            'success' => true,
            'message' => 'Patient registered successfully',
            'data' => new PatientResource($patient)

        ],201);
    }

public function show(Patient $patient)
    {
        $patient->load([

            'registeredBy:id,name',
            'medicalHistories.createdBy:id,name',
            'allergies.createdBy:id,name',
            'vitals.recordedBy:id,name',
            'documents.uploadedBy:id,name',
            'appointments.doctor',
            'consultations.doctor',
            'invoices'

        ]);

return new PatientResource($patient);
    }

public function update(Request $request, Patient $patient)
    {
        $validator = Validator::make($request->all(), [

            'full_name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'date_of_birth' => 'nullable|date',
            'gender' => 'nullable|in:male,female,other',
            'address' => 'nullable|string',
            'blood_group' => 'nullable|string|max:10',
            'emergency_contact_name' => 'nullable|string|max:255',
            'emergency_contact_phone' => 'nullable|string|max:20',
            'medical_history' => 'nullable|string',

        ]);

if ($validator->fails()) {

            return response()->json([

                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors()

            ],422);

        }

$patient->update($validator->validated());

return response()->json([

            'success' => true,
            'message' => 'Patient updated successfully',
            'data' => new PatientResource($patient)

        ]);
    }

public function destroy(Patient $patient)
    {
        $patient->delete();

return response()->json([

            'success' => true,
            'message' => 'Patient record removed successfully'

        ]);
    }
}