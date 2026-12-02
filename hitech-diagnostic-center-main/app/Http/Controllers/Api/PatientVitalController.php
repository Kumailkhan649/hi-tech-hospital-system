<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientVitalResource;
use App\Models\Patient;
use App\Models\PatientVital;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PatientVitalController extends Controller
{
    public function index(Patient $patient)
    {
        return PatientVitalResource::collection(
            $patient->vitals()
                ->latest()
                ->get()
        );
    }

public function store(Request $request, Patient $patient)
    {
        $validator = Validator::make($request->all(), [
            'temperature' => 'nullable|numeric',
            'blood_pressure' => 'nullable|string|max:50',
            'heart_rate' => 'nullable|integer',
            'weight' => 'nullable|numeric',
            'height' => 'nullable|numeric',
            'oxygen_level' => 'nullable|integer|min:0|max:100',
        ]);

if ($validator->fails()) {
            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);
        }

$vital = PatientVital::create([
            'patient_id'=>$patient->id,
            'temperature'=>$request->temperature,
            'blood_pressure'=>$request->blood_pressure,
            'heart_rate'=>$request->heart_rate,
            'weight'=>$request->weight,
            'height'=>$request->height,
            'oxygen_level'=>$request->oxygen_level,
            'recorded_by'=>$request->user()->id,
        ]);

return response()->json(
            new PatientVitalResource($vital),
            201
        );
    }

public function update(Request $request, Patient $patient, PatientVital $vital)
    {
        abort_unless((int) $vital->patient_id === (int) $patient->id, 404);
        $validator = Validator::make($request->all(), [
            'temperature' => 'nullable|numeric',
            'blood_pressure' => 'nullable|string|max:50',
            'heart_rate' => 'nullable|integer',
            'weight' => 'nullable|numeric',
            'height' => 'nullable|numeric',
            'oxygen_level' => 'nullable|integer|min:0|max:100',
        ]);

if ($validator->fails()) {
            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);
        }

$vital->update($validator->validated());

return new PatientVitalResource($vital);
    }

public function destroy(Patient $patient, PatientVital $vital)
    {
        abort_unless((int) $vital->patient_id === (int) $patient->id, 404);
        $vital->delete();

        return response()->json([
            'message'=>'Vital deleted successfully'
        ]);
    }
}