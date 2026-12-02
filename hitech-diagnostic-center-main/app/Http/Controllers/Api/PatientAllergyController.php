<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientAllergyResource;
use App\Models\Patient;
use App\Models\PatientAllergy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PatientAllergyController extends Controller
{
    public function index(Patient $patient)
    {
        return PatientAllergyResource::collection(
            $patient->allergies()
                ->latest()
                ->get()
        );
    }

public function store(Request $request, Patient $patient)
    {
        $validator = Validator::make($request->all(), [
            'allergy_name' => 'required|string|max:255',
            'reaction' => 'nullable|string',
            'severity' => 'nullable|in:low,medium,high',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

$allergy = PatientAllergy::create([
            'patient_id' => $patient->id,
            'allergy_name' => $request->allergy_name,
            'reaction' => $request->reaction,
            'severity' => $request->severity ?? 'low',
            'notes' => $request->notes,
            'created_by' => $request->user()->id,
        ]);

return response()->json(
            new PatientAllergyResource($allergy),
            201
        );
    }

public function update(Request $request, Patient $patient, PatientAllergy $allergy)
    {
        abort_unless((int) $allergy->patient_id === (int) $patient->id, 404);
        $validator = Validator::make($request->all(), [
            'allergy_name' => 'sometimes|required|string|max:255',
            'reaction' => 'nullable|string',
            'severity' => 'nullable|in:low,medium,high',
            'notes' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

$allergy->update($validator->validated());

return new PatientAllergyResource($allergy);
    }

public function destroy(Patient $patient, PatientAllergy $allergy)
    {
        abort_unless((int) $allergy->patient_id === (int) $patient->id, 404);
        $allergy->delete();

        return response()->json([
            'message' => 'Allergy deleted successfully'
        ]);
    }
}