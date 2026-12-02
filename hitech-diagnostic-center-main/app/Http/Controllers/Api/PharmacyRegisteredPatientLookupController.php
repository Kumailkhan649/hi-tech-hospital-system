<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * HITECH_STEP30_REGISTERED_PHARMACY_PATIENTS_V1
 * Pharmacy-only, read-only patient lookup independent of consultations/Rx.
 * Only minimal identity fields are returned, with a capped result size.
 */
class PharmacyRegisteredPatientLookupController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
        ]);
        $term = trim((string) ($validated['search'] ?? ''));
        $query = Patient::query()->select(['id', 'patient_id', 'full_name', 'phone']);

        if ($term !== '') {
            if (strlen($term) < 2) {
                return response()->json([
                    'data' => [],
                    'meta' => ['total' => 0, 'last_page' => 1],
                ]);
            }

            // Bound parameters protect SQL; only registered patients are searched.
            $needle = '%' . $term . '%';
            $query->where(function ($q) use ($needle) {
                $q->where('full_name', 'like', $needle)
                    ->orWhere('phone', 'like', $needle)
                    ->orWhere('patient_id', 'like', $needle);
            });
        }

        $patients = $query->orderByDesc('id')->limit(20)->get();

        return response()->json([
            'data' => $patients,
            'meta' => ['total' => $patients->count(), 'last_page' => 1],
        ]);
    }
}
