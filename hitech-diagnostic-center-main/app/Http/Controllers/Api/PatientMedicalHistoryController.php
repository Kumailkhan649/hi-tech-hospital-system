<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\PatientMedicalHistory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PatientMedicalHistoryController extends Controller
{
    public function index(Patient $patient)
    {
        return response()->json(
            $patient->medicalHistories()->latest()->get()
        );
    }

public function store(Request $request, Patient $patient)
    {
        $validator = Validator::make($request->all(), [
            'condition_name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'diagnosed_date' => 'nullable|date',
            'status' => 'nullable|in:active,resolved',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);
        }

$history = PatientMedicalHistory::create([
            'patient_id'=>$patient->id,
            'condition_name'=>$request->condition_name,
            'description'=>$request->description,
            'diagnosed_date'=>$request->diagnosed_date,
            'status'=>$request->status ?? 'active',
            'created_by'=>$request->user()->id,
        ]);

return response()->json([
            'message'=>'Medical history added successfully',
            'data'=>$history
        ],201);
    }

public function update(Request $request, Patient $patient, PatientMedicalHistory $history)
    {
        abort_unless((int) $history->patient_id === (int) $patient->id, 404);

        $validator = Validator::make($request->all(), [
            'condition_name' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string',
            'diagnosed_date' => 'nullable|date',
            'status' => 'nullable|in:active,resolved',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $history->update($validator->validated());

        return response()->json([
            'message'=>'Medical history updated',
            'data'=>$history
        ]);
    }

public function destroy(Patient $patient, PatientMedicalHistory $history)
    {
        abort_unless((int) $history->patient_id === (int) $patient->id, 404);
        $history->delete();

        return response()->json([
            'message'=>'Medical history deleted'
        ]);
    }
}