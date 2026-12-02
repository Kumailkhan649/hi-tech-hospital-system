<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\PhysiotherapyPlan;
use App\Models\PhysiotherapySession;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PhysiotherapyDashboardController extends Controller
{
    private function scopedPlans(Request $request)
    {
        $query = PhysiotherapyPlan::query();

if ($request->user()->role?->slug === 'physiotherapist') {
            $query->where('therapist_id', $request->user()->id);
        }

return $query;
    }

public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'in:active,completed,discontinued'],
            'condition' => ['nullable', 'string', 'max:255'],
            'therapist_id' => ['nullable', 'integer', 'exists:users,id'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

$scope = $this->scopedPlans($request);

$plansQuery = (clone $scope)
            ->with([
                'patient:id,patient_id,full_name',
                'therapist:id,name',
            ])
            ->withCount([
                'sessions as completed_sessions_count' =>
                    fn ($q) => $q->where('status', 'completed'),

'sessions as scheduled_sessions_count' =>
                    fn ($q) => $q->where('status', 'scheduled'),
            ])
            ->withMin([
                'sessions as next_session_date' => fn ($q) => $q
                    ->where('status', 'scheduled')
                    ->where('session_date', '>=', now()),
            ], 'session_date');

if ($term = trim($filters['search'] ?? '')) {
            $plansQuery->where(function ($q) use ($term) {
                $q->where('condition', 'like', '%' . $term . '%')
                    ->orWhereHas(
                        'patient',
                        fn ($p) => $p
                            ->where('full_name', 'like', '%' . $term . '%')
                            ->orWhere('patient_id', 'like', '%' . $term . '%')
                    )
                    ->orWhereHas(
                        'therapist',
                        fn ($t) => $t->where('name', 'like', '%' . $term . '%')
                    );
            });
        }

if (!empty($filters['status'])) {
            $plansQuery->where('status', $filters['status']);
        }

if (!empty($filters['condition'])) {
            $plansQuery->where('condition', $filters['condition']);
        }

if (!empty($filters['therapist_id'])) {
            $plansQuery->where('therapist_id', $filters['therapist_id']);
        }

if (!empty($filters['from'])) {
            $plansQuery->whereDate('created_at', '>=', $filters['from']);
        }

if (!empty($filters['to'])) {
            $plansQuery->whereDate('created_at', '<=', $filters['to']);
        }

$planIds = fn ($query) => $query
            ->whereIn(
                'physiotherapy_plan_id',
                (clone $scope)->select('id')
            );

$completed = $planIds(PhysiotherapySession::query())
            ->where('status', 'completed')
            ->count();

$upcoming = $planIds(PhysiotherapySession::query())
            ->where('status', 'scheduled')
            ->where('session_date', '>=', now())
            ->count();

$upcomingRows = $planIds(PhysiotherapySession::query())
            ->where('status', 'scheduled')
            ->where('session_date', '>=', now())
            ->with('plan.patient:id,patient_id,full_name')
            ->orderBy('session_date')
            ->limit(5)
            ->get([
                'id',
                'physiotherapy_plan_id',
                'session_date',
                'status',
            ]);

$conditions = (clone $scope)
            ->select('condition', DB::raw('COUNT(*) as total'))
            ->whereNotNull('condition')
            ->groupBy('condition')
            ->orderByDesc('total')
            ->limit(20)
            ->get();

return response()->json([
            'plans' => $plansQuery
                ->orderByDesc('id')
                ->paginate(20),

'stats' => [
                'patients' => (clone $scope)
                    ->distinct()
                    ->count('patient_id'),

'active_plans' => (clone $scope)
                    ->where('status', 'active')
                    ->count(),

'completed_sessions' => $completed,
                'upcoming_sessions' => $upcoming,
            ],

'upcoming' => $upcomingRows,
            'conditions' => $conditions,
        ]);
    }

public function show(
        Request $request,
        PhysiotherapyPlan $plan
    ): JsonResponse {
        abort_unless(
            $this->scopedPlans($request)
                ->whereKey($plan->id)
                ->exists(),
            404
        );

return response()->json([
            'plan' => $plan->load([
                'patient:id,patient_id,full_name',
                'therapist:id,name',
                'sessions' => fn ($q) =>
                    $q->orderByDesc('session_date'),
            ]),
        ]);
    }

public function patients(Request $request): JsonResponse
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
        ]);

$term = trim($data['search'] ?? '');

if (mb_strlen($term) < 2) {
            return response()->json(['data' => []]);
        }

return response()->json([
            'data' => Patient::query()
                ->select(['id', 'patient_id', 'full_name'])
                ->where(fn ($q) =>
                    $q->where('full_name', 'like', '%' . $term . '%')
                        ->orWhere('patient_id', 'like', '%' . $term . '%')
                )
                ->orderBy('full_name')
                ->limit(15)
                ->get(),
        ]);
    }

public function therapists(): JsonResponse
    {
        return response()->json([
            'data' => User::query()
                ->whereHas(
                    'role',
                    fn ($q) => $q->where('slug', 'physiotherapist')
                )
                ->select(['id', 'name'])
                ->orderBy('name')
                ->get(),
        ]);
    }
}
