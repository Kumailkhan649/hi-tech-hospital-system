<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PrivatePatientAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * HITECH_PRIVATE_VIEWER_STEP7
 * Read-only, visit-scoped access. No patient-wide fallbacks are permitted.
 * All routes MUST be behind auth:sanctum, active.user, and role:private_patient_viewer.
 */
class PrivatePatientViewerController extends Controller
{
    private const MAX_ASSIGNMENTS = 200;
    private const MAX_ROWS_PER_TABLE = 150;

    private const MODULES = [
        'consultations' => ['consultations'],
        'labs' => ['lab_requests', 'lab_results'],
        'radiology' => ['radiology_requests', 'radiology_images'],
        'medicines' => ['prescriptions', 'dispensed_medicines'],
        'invoices' => ['invoices', 'invoice_items', 'payments'],
    ];

    private function activeAssignments(?string $date = null)
    {
        $query = PrivatePatientAssignment::query()
            ->whereNull('removed_at')
            ->orderByDesc('service_date')
            ->orderByDesc('id');

        if ($date !== null) {
            $query->whereDate('service_date', $date);
        }

        return $query->limit(self::MAX_ASSIGNMENTS)->get();
    }

    private function assignment(int $appointmentId): PrivatePatientAssignment
    {
        return PrivatePatientAssignment::query()
            ->where('appointment_id', $appointmentId)
            ->whereNull('removed_at')
            ->firstOrFail();
    }

    private function whitelistedRecord(string $table, int $id, array $fields): ?array
    {
        if ($id < 1 || !Schema::hasTable($table)) {
            return null;
        }

        $columns = array_values(array_intersect($fields, Schema::getColumnListing($table)));
        if (count($columns) === 0) {
            return null;
        }

        $record = DB::table($table)->where('id', $id)->first($columns);
        return $record ? (array) $record : null;
    }

    private function summary(PrivatePatientAssignment $assignment): array
    {
        return [
            'appointment_id' => (int) $assignment->appointment_id,
            'patient_id' => (int) $assignment->patient_id,
            'service_date' => $assignment->service_date?->format('Y-m-d'),
            'patient' => $this->whitelistedRecord('patients', (int) $assignment->patient_id, [
                'id', 'name', 'full_name', 'first_name', 'last_name',
                'patient_code', 'patient_id', 'mrn', 'gender', 'date_of_birth',
                'phone', 'mobile',
            ]),
            'appointment' => $this->whitelistedRecord('appointments', (int) $assignment->appointment_id, [
                'id', 'patient_id', 'doctor_id', 'appointment_date', 'appointment_time',
                'date', 'time', 'status', 'reason', 'visit_type', 'token_number',
            ]),
        ];
    }

    /**
     * Fetch ONLY rows with an appointment/linked record reference we already proved
     * belongs to the selected appointment. An unmatched table returns [] (fail closed).
     * Even when the table includes patient_id, patient_id alone is NEVER a scope.
     */
    private function linkedRows(string $table, array $parents, int $patientId): array
    {
        if (!Schema::hasTable($table)) {
            return [];
        }

        $columns = Schema::getColumnListing($table);
        $filters = [];

        foreach ($parents as $field => $ids) {
            if (!in_array($field, $columns, true)) {
                continue;
            }
            $ids = array_values(array_unique(array_filter(array_map('intval', $ids),
                static fn (int $id): bool => $id > 0)));
            if ($ids !== []) {
                $filters[$field] = $ids;
            }
        }

        if ($filters === []) {
            return [];
        }

        $query = DB::table($table)->where(function ($q) use ($filters): void {
            foreach ($filters as $field => $ids) {
                $q->orWhereIn($field, $ids);
            }
        });

        if (in_array('patient_id', $columns, true)) {
            $query->where('patient_id', $patientId);
        }

        if (in_array('id', $columns, true)) {
            $query->orderBy('id');
        }

        $records = $query->limit(self::MAX_ROWS_PER_TABLE)->get();
        return $records->map(static fn ($r): array => (array) $r)->all();
    }

    private function ids(array $rows): array
    {
        return array_values(array_filter(array_map(
            static fn (array $row): int => (int) ($row['id'] ?? 0), $rows
        ), static fn (int $id): bool => $id > 0));
    }

    private function detailed(PrivatePatientAssignment $assignment): array
    {
        $appointmentId = (int) $assignment->appointment_id;
        $patientId = (int) $assignment->patient_id;
        $parent = ['appointment_id' => [$appointmentId]];

        $consultations = $this->linkedRows('consultations', $parent, $patientId);
        $consultationParents = $parent + ['consultation_id' => $this->ids($consultations)];
        $labRequests = $this->linkedRows('lab_requests', $consultationParents, $patientId);
        $radiologyRequests = $this->linkedRows('radiology_requests', $consultationParents, $patientId);
        $prescriptions = $this->linkedRows('prescriptions', $consultationParents, $patientId);
        $invoices = $this->linkedRows('invoices', $consultationParents, $patientId);

        return array_merge($this->summary($assignment), [
            'consultations' => $consultations,
            'lab_requests' => $labRequests,
            'lab_results' => $this->linkedRows('lab_results', [
                'lab_request_id' => $this->ids($labRequests),
            ], $patientId),
            'radiology_requests' => $radiologyRequests,
            'radiology_images' => $this->linkedRows('radiology_images', [
                'radiology_request_id' => $this->ids($radiologyRequests),
            ], $patientId),
            'prescriptions' => $prescriptions,
            'dispensed_medicines' => $this->linkedRows('dispensed_medicines', [
                'prescription_id' => $this->ids($prescriptions),
            ], $patientId),
            'invoices' => $invoices,
            'invoice_items' => $this->linkedRows('invoice_items', [
                'invoice_id' => $this->ids($invoices),
            ], $patientId),
            'payments' => $this->linkedRows('payments', [
                'invoice_id' => $this->ids($invoices),
            ], $patientId),
        ]);
    }

    public function visits(): JsonResponse
    {
        $assignments = $this->activeAssignments();
        return response()->json([
            'data' => $assignments->map(fn ($assignment): array => $this->summary($assignment))->values(),
            'limit' => self::MAX_ASSIGNMENTS,
        ]);
    }

    public function show(int $appointment): JsonResponse
    {
        return response()->json(['data' => $this->detailed($this->assignment($appointment))]);
    }

    public function module(Request $request, string $module): JsonResponse
    {
        abort_unless(array_key_exists($module, self::MODULES), 404);
        $validated = $request->validate(['date' => ['nullable', 'date_format:Y-m-d']]);
        $date = $validated['date'] ?? null;
        $rows = [];
        $truncated = false;

        foreach ($this->activeAssignments($date) as $assignment) {
            $visit = $this->detailed($assignment);
            foreach (self::MODULES[$module] as $table) {
                foreach ($visit[$table] as $record) {
                    if (count($rows) >= 500) {
                        $truncated = true;
                        break 3;
                    }
                    $rows[] = [
                        'appointment_id' => $visit['appointment_id'],
                        'service_date' => $visit['service_date'],
                        'patient' => $visit['patient'],
                        'type' => $table,
                        'record' => $record,
                    ];
                }
            }
        }

        return response()->json(['data' => $rows, 'truncated' => $truncated]);
    }

    /**
     * HITECH_STEP18_PERIOD_REPORTS
     * Scoped, paginated summaries for the selected period only. The role guard on
     * /daily-report is unchanged; legacy date-only calls still use dailyReport().
     */
    private function periodReport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['required', 'in:daily,monthly,yearly,all'],
            'date' => ['nullable', 'date_format:Y-m-d'],
            'search' => ['nullable', 'string', 'max:80'],
            'page' => ['nullable', 'integer', 'min:1', 'max:1000000'],
        ]);
        $period = $validated['period'];
        $date = $validated['date'] ?? null;
        $page = (int) ($validated['page'] ?? 1);
        $perPage = 50;
        if ($period !== 'all' && $date === null) {
            return response()->json(['message' => 'A date is required for the selected report period.'], 422);
        }

        $query = PrivatePatientAssignment::query()->whereNull('removed_at');
        if ($period === 'daily') {
            $query->whereDate('service_date', $date);
        } elseif ($period === 'monthly') {
            $prefix = substr($date, 0, 7);
            $query->whereBetween('service_date', [$prefix . '-01', date('Y-m-t', strtotime($prefix . '-01'))]);
        } elseif ($period === 'yearly') {
            $year = substr($date, 0, 4);
            $query->whereBetween('service_date', [$year . '-01-01', $year . '-12-31']);
        }

        $search = trim((string) ($validated['search'] ?? ''));
        if ($search !== '') {
            $columns = Schema::hasTable('patients') ? Schema::getColumnListing('patients') : [];
            $fields = array_values(array_intersect($columns, [
                'name', 'full_name', 'first_name', 'last_name', 'patient_code',
                'patient_id', 'mrn', 'phone', 'mobile',
            ]));
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($q) use ($search, $fields, $like): void {
                if (ctype_digit($search)) {
                    $q->orWhere('appointment_id', (int) $search);
                }
                if ($fields !== []) {
                    $q->orWhereHas('patient', function ($patientQuery) use ($fields, $like): void {
                        $patientQuery->where(function ($filter) use ($fields, $like): void {
                            foreach ($fields as $field) {
                                $filter->orWhere($field, 'like', $like);
                            }
                        });
                    });
                }
            });
        }

        $totals = [
            'patients' => (clone $query)->distinct()->count('patient_id'),
            'visits' => (clone $query)->count(),
            'consultations' => 0, 'lab_requests' => 0, 'radiology_requests' => 0,
            'prescriptions' => 0, 'invoices' => 0,
        ];
        $lastPage = max(1, (int) ceil($totals['visits'] / $perPage));
        if ($page > $lastPage) {
            return response()->json(['message' => 'Report page is outside the available range.'], 422);
        }

        // Calculate totals across ALL matching authorized visits, not just the displayed page.
        // Stream assignment rows so All Reports does not silently stop at MAX_ASSIGNMENTS.
        $offset = ($page - 1) * $perPage;
        $index = 0;
        $rows = [];
        foreach ((clone $query)->orderByDesc('service_date')->orderByDesc('id')->cursor() as $assignment) {
            $appointmentId = (int) $assignment->appointment_id;
            $patientId = (int) $assignment->patient_id;
            $consultations = $this->reportScopedRows('consultations', [
                'appointment_id' => [$appointmentId],
            ], $patientId);
            $consultationIds = $consultations ? $consultations->pluck('id')->map(static fn ($v): int => (int) $v)->all() : [];
            $parents = ['appointment_id' => [$appointmentId], 'consultation_id' => $consultationIds];
            $numbers = [
                'consultations' => count($consultationIds),
                'lab_requests' => $this->reportScopedCount('lab_requests', $parents, $patientId),
                'radiology_requests' => $this->reportScopedCount('radiology_requests', $parents, $patientId),
                'prescriptions' => $this->reportScopedCount('prescriptions', $parents, $patientId),
                'invoices' => $this->reportScopedCount('invoices', $parents, $patientId),
            ];
            foreach ($numbers as $key => $amount) {
                $totals[$key] += $amount;
            }
            if ($index >= $offset && $index < $offset + $perPage) {
                $rows[] = array_merge($this->summary($assignment), $numbers);
            }
            $index++;
        }

        return response()->json([
            'period' => $period, 'date' => $date, 'totals' => $totals,
            'data' => $rows,
            'pagination' => ['page' => $page, 'per_page' => $perPage,
                'total' => $totals['visits'], 'last_page' => $lastPage],
        ]);
    }

    /** Build a count query using ONLY directly linked appointment/consultation records. */
    private function reportScopedRows(string $table, array $parents, int $patientId)
    {
        if (!Schema::hasTable($table)) {
            return null;
        }
        $columns = Schema::getColumnListing($table);
        $filters = [];
        foreach ($parents as $field => $ids) {
            if (!in_array($field, $columns, true)) {
                continue;
            }
            $validIds = array_values(array_unique(array_filter(array_map('intval', $ids),
                static fn (int $id): bool => $id > 0)));
            if ($validIds !== []) {
                $filters[$field] = $validIds;
            }
        }
        if ($filters === []) {
            return null; // Never use patient_id alone as the scope.
        }
        $query = DB::table($table)->where(function ($builder) use ($filters): void {
            foreach ($filters as $field => $ids) {
                $builder->orWhereIn($field, $ids);
            }
        });
        if (in_array('patient_id', $columns, true)) {
            $query->where('patient_id', $patientId);
        }
        return $query;
    }

    private function reportScopedCount(string $table, array $parents, int $patientId): int
    {
        $query = $this->reportScopedRows($table, $parents, $patientId);
        return $query ? (int) $query->count() : 0;
    }

    public function dailyReport(Request $request): JsonResponse
    {
        if ($request->query('period') !== null) {
            return $this->periodReport($request);
        }
        $validated = $request->validate(['date' => ['required', 'date_format:Y-m-d']]);
        $visits = [];
        $totals = ['patients' => 0, 'visits' => 0, 'consultations' => 0,
            'lab_requests' => 0, 'radiology_requests' => 0, 'prescriptions' => 0,
            'invoices' => 0];
        $patients = [];

        foreach ($this->activeAssignments($validated['date']) as $assignment) {
            $visit = $this->detailed($assignment);
            $visits[] = $visit;
            $patients[$visit['patient_id']] = true;
            $totals['visits']++;
            foreach (['consultations', 'lab_requests', 'radiology_requests', 'prescriptions', 'invoices'] as $key) {
                $totals[$key] += count($visit[$key]);
            }
        }
        $totals['patients'] = count($patients);

        return response()->json([
            'date' => $validated['date'],
            'totals' => $totals,
            'data' => $visits,
            'limit' => self::MAX_ASSIGNMENTS,
        ]);
    }
}
