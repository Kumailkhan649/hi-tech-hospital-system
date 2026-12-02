<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\PrivatePatientAssignment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PrivatePatientManagementController extends Controller
{
    public function visits(Request $request)
    {
        $input = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
            'all_dates' => ['nullable', 'boolean'],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $allDates = (bool) ($input['all_dates'] ?? false);
        $day = $input['date'] ?? now('Asia/Karachi')->toDateString();
        $search = trim((string) ($input['search'] ?? ''));

        $query = Appointment::query()
            ->with(['patient:id,patient_id,full_name,phone', 'doctor.user:id,name'])
            ->where('status', '!=', 'cancelled');

        if (!$allDates) {
            $query->whereDate('appointment_date', $day);
        }

        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($builder) use ($search, $like) {
                $builder->whereHas('patient', function ($patient) use ($like) {
                    $patient->where(function ($nested) use ($like) {
                        $nested->where('full_name', 'like', $like)
                            ->orWhere('patient_id', 'like', $like)
                            ->orWhere('phone', 'like', $like);
                    });
                });
                if (ctype_digit($search)) {
                    $builder->orWhere('id', (int) $search);
                }
            });
        }

        if ($allDates) {
            $query->orderByDesc('appointment_date')->orderByDesc('id');
        } else {
            $query->orderBy('appointment_date')->orderBy('id');
        }

        $visits = $query->paginate(50);

        $active = PrivatePatientAssignment::query()
            ->whereIn('appointment_id', $visits->getCollection()->pluck('id'))
            ->whereNull('removed_at')
            ->pluck('id', 'appointment_id');

        $visits->getCollection()->transform(function (Appointment $visit) use ($active) {
            return [
                'appointment_id' => $visit->id,
                'appointment_date' => $visit->appointment_date?->toIso8601String(),
                'service_date' => $visit->appointment_date?->format('Y-m-d'),
                'status' => $visit->status,
                'patient' => $visit->patient ? [
                    'id' => $visit->patient->id,
                    'patient_id' => $visit->patient->patient_id,
                    'full_name' => $visit->patient->full_name,
                    'phone' => $visit->patient->phone,
                ] : null,
                'doctor' => $visit->doctor?->user?->name,
                'selected' => $active->has($visit->id),
            ];
        });

        return response()->json($visits);
    }

    public function selected(Request $request)
    {
        $input = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
            'all_dates' => ['nullable', 'boolean'],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $allDates = (bool) ($input['all_dates'] ?? false);
        $day = $input['date'] ?? now('Asia/Karachi')->toDateString();
        $search = trim((string) ($input['search'] ?? ''));

        $query = PrivatePatientAssignment::query()
            ->with([
                'patient:id,patient_id,full_name,phone',
                'appointment:id,appointment_date,status,patient_id',
            ])
            ->whereNull('removed_at');

        if (!$allDates) {
            $query->whereDate('service_date', $day);
        }

        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($builder) use ($search, $like) {
                $builder->whereHas('patient', function ($patient) use ($like) {
                    $patient->where(function ($nested) use ($like) {
                        $nested->where('full_name', 'like', $like)
                            ->orWhere('patient_id', 'like', $like)
                            ->orWhere('phone', 'like', $like);
                    });
                });
                if (ctype_digit($search)) {
                    $builder->orWhere('appointment_id', (int) $search);
                }
            });
        }

        return response()->json($query->orderByDesc('selected_at')->paginate(50));
    }

    public function store(Request $request)
    {
        $input = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'appointment_ids' => ['required', 'array', 'min:1', 'max:100'],
            'appointment_ids.*' => ['required', 'integer', 'distinct', 'min:1'],
        ]);

        $day = $input['date'];
        $ids = $input['appointment_ids'];
        sort($ids, SORT_NUMERIC);

        $count = DB::transaction(function () use ($ids, $day, $request) {
            // Lock appointments in deterministic order to serialize concurrent selections.
            $visits = Appointment::query()
                ->whereIn('id', $ids)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($visits->count() !== count($ids)) {
                throw ValidationException::withMessages([
                    'appointment_ids' => 'One or more visits were not found.',
                ]);
            }

            foreach ($visits as $visit) {
                if (
                    $visit->appointment_date?->format('Y-m-d') !== $day ||
                    $visit->status === 'cancelled'
                ) {
                    throw ValidationException::withMessages([
                        'appointment_ids' => 'Visits must be active appointments on the selected date.',
                    ]);
                }
            }

            $changed = 0;

            foreach ($visits as $visit) {
                $assignment = PrivatePatientAssignment::query()
                    ->where('appointment_id', $visit->id)
                    ->first();

                if ($assignment && $assignment->removed_at === null) {
                    continue;
                }

                if ($assignment) {
                    $assignment->update([
                        'patient_id' => $visit->patient_id,
                        'service_date' => $day,
                        'selected_by' => $request->user()->id,
                        'selected_at' => now(),
                        'removed_by' => null,
                        'removed_at' => null,
                    ]);
                } else {
                    $assignment = PrivatePatientAssignment::create([
                        'appointment_id' => $visit->id,
                        'patient_id' => $visit->patient_id,
                        'service_date' => $day,
                        'selected_by' => $request->user()->id,
                        'selected_at' => now(),
                    ]);
                }

                DB::table('private_patient_assignment_events')->insert([
                    'assignment_id' => $assignment->id,
                    'actor_id' => $request->user()->id,
                    'action' => 'selected',
                    'created_at' => now(),
                ]);

                $changed++;
            }

            return $changed;
        }, 3);

        return response()->json([
            'message' => 'Selected visits saved.',
            'newly_selected' => $count,
        ]);
    }

    public function remove(Request $request, Appointment $appointment)
    {
        DB::transaction(function () use ($request, $appointment) {
            $assignment = PrivatePatientAssignment::query()
                ->where('appointment_id', $appointment->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($assignment->removed_at !== null) {
                abort(404, 'Visit is not currently selected.');
            }

            $assignment->update([
                'removed_by' => $request->user()->id,
                'removed_at' => now(),
            ]);

            DB::table('private_patient_assignment_events')->insert([
                'assignment_id' => $assignment->id,
                'actor_id' => $request->user()->id,
                'action' => 'removed',
                'created_at' => now(),
            ]);
        }, 3);

        return response()->json(['message' => 'Visit removed from private access.']);
    }
}
