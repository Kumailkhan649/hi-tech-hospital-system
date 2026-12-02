<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PendingDoctorPrescriptionsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
        ]);

        // Pending means no dispensing record is linked to this
        // particular prescription. It does not change stock or billing.
        $query = DB::table('prescriptions as p')
            ->join(
                'consultations as c',
                'c.id',
                '=',
                'p.consultation_id'
            )
            ->join(
                'patients as pat',
                'pat.id',
                '=',
                'c.patient_id'
            )
            ->leftJoin(
                'medicines as m',
                'm.id',
                '=',
                'p.medicine_id'
            )
            ->whereNotExists(function ($subquery) {
                $subquery->selectRaw('1')
                    ->from('dispensed_medicines as d')
                    ->whereColumn('d.prescription_id', 'p.id');
            })
            ->select([
                'p.id',
                'p.medicine_id',
                'p.dosage',
                'p.frequency',
                'p.duration',
                'p.created_at',
                'pat.id as patient_id',
                'pat.patient_id as patient_code',
                'pat.full_name as patient_name',
            ])
            ->selectRaw(
                "COALESCE(NULLIF(p.medicine_name, ''), m.name, 'Prescribed medicine') as medicine_name"
            )
            ->orderByDesc('p.id');

        $results = $query->paginate(100);

        return response()->json([
            'data' => $results->items(),
            'meta' => [
                'total' => $results->total(),
                'current_page' => $results->currentPage(),
                'last_page' => $results->lastPage(),
            ],
        ]);
    }
}