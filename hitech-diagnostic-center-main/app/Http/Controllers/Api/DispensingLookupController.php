<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Prescription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DispensingLookupController extends Controller
{
    public function patients(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
        ]);

$search = trim($validated['search'] ?? '');

if (mb_strlen($search) < 2) {
            return response()->json([
                'data' => [],
                'total' => 0,
                'last_page' => 1,
                'current_page' => 1,
            ]);
        }

$pattern = '%' . addcslashes($search, '%_\\') . '%';

$patients = Patient::query()
            ->select(['id', 'patient_id', 'full_name', 'phone'])
            ->where(function ($query) use ($pattern) {
                $query->where('full_name', 'like', $pattern)
                    ->orWhere('patient_id', 'like', $pattern)
                    ->orWhere('phone', 'like', $pattern);
            })
            ->orderBy('full_name')
            ->paginate(15);

return response()->json($patients);
    }

public function prescriptions(Patient $patient): JsonResponse
    {
        $prescriptions = Prescription::query()
            ->whereHas('consultation', function ($query) use ($patient) {
                $query->where('patient_id', $patient->id);
            })
            ->with('medicine')
            ->latest('id')
            ->limit(100)
            ->get([
                'id',
                'consultation_id',
                'medicine_id',
                'medicine_name',
                'dosage',
                'frequency',
                'duration',
                'instructions',
                'created_at',
            ]);

return response()->json([
            'data' => $prescriptions,
            'patient' => $patient->only([
                'id', 'patient_id', 'full_name', 'phone'
            ]),
        ]);
    }
}
