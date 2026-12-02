<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Patient;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Payment;
use App\Models\Medicine;
use App\Models\LabRequest;
use App\Models\RadiologyRequest;
use App\Models\PhysiotherapyPlan;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReportController extends Controller
{

public function dashboard(Request $request)
    {
        $validated = $request->validate([
            'period' => ['sometimes', 'in:7_days,30_days'],
        ]);

        $period = $validated['period'] ?? '7_days';
        $days = $period === '30_days' ? 30 : 7;

        $today = today();
        $tomorrow = $today->copy()->addDay();
        $yesterday = $today->copy()->subDay();

$periodStart = $today->copy()->subDays($days - 1);
        $previousStart = $periodStart->copy()->subDays($days);

        $patientsToday = Patient::whereDate(
            'created_at',
            $today
        )->count();

        $appointmentsToday = Appointment::whereDate(
            'appointment_date',
            $today
        )->count();

        $appointmentsYesterday = Appointment::whereDate(
            'appointment_date',
            $yesterday
        )->count();

        $newPatients = Patient::query()
            ->where('created_at', '>=', $periodStart)
            ->where('created_at', '<', $tomorrow)
            ->count();

        $previousNewPatients = Patient::query()
            ->where('created_at', '>=', $previousStart)
            ->where('created_at', '<', $periodStart)
            ->count();

$visits = Appointment::query()
            ->where('status', 'completed')
            ->where('appointment_date', '>=', $periodStart)
            ->where('appointment_date', '<', $tomorrow)
            ->count();

        $previousVisits = Appointment::query()
            ->where('status', 'completed')
            ->where('appointment_date', '>=', $previousStart)
            ->where('appointment_date', '<', $periodStart)
            ->count();

$registrationCounts = Patient::query()
            ->where('created_at', '>=', $periodStart)
            ->where('created_at', '<', $tomorrow)
            ->selectRaw(
                'DATE(created_at) AS registration_date, COUNT(*) AS total'
            )
            ->groupByRaw('DATE(created_at)')
            ->pluck('total', 'registration_date');

        $patientSeries = [];

        for ($index = 0; $index < $days; $index++) {
            $date = $periodStart->copy()->addDays($index);
            $dateKey = $date->toDateString();

            $patientSeries[] = [
                'date' => $dateKey,
                'label' => $days === 7
                    ? $date->format('D')
                    : $date->format('d M'),
                'value' => (int) (
                    $registrationCounts[$dateKey] ?? 0
                ),
            ];
        }

        return response()->json([

            'patients' => [
                'total' => Patient::count(),
                'today' => $patientsToday,
            ],

            'appointments' => [
                'total' => Appointment::count(),
                'today' => $appointmentsToday,

'yesterday' => $appointmentsYesterday,
                'comparison' => $this->comparison(
                    $appointmentsToday,
                    $appointmentsYesterday
                ),
            ],

            'consultations' => [
                'total' => Consultation::count(),
            ],

            'revenue' => [
                'total_paid' => Payment::where(
                    'is_refunded',
                    false
                )->sum('amount'),

                'today' => Payment::whereDate(
                    'created_at',
                    $today
                )
                    ->where('is_refunded', false)
                    ->sum('amount'),
            ],

'laboratory' => [
                'pending' => LabRequest::where(
                    'status',
                    'pending'
                )->count(),

'comparison' => null,
                'series' => null,
                'history_available' => false,
            ],

            'pharmacy' => [
                'low_stock' => Medicine::where(
                    'quantity',
                    '<',
                    10
                )->count(),

                'low_stock_threshold' => 10,

'comparison' => null,
                'series' => null,
                'history_available' => false,
            ],

            'physiotherapy' => [
                'active' => PhysiotherapyPlan::where(
                    'status',
                    'active'
                )->count(),

'comparison' => null,
                'series' => null,
                'history_available' => false,
            ],

'patient_statistics' => [
                'period' => $period,
                'date_from' => $periodStart->toDateString(),
                'date_to' => $today->toDateString(),

                'previous_date_from' => $previousStart->toDateString(),
                'previous_date_to' => $periodStart
                    ->copy()
                    ->subDay()
                    ->toDateString(),

                'includes_partial_today' => true,
                'chart_metric' => 'new_patient_registrations',
                'series' => $patientSeries,

                'new_patients' => [
                    'value' => $newPatients,
                    'comparison' => $this->comparison(
                        $newPatients,
                        $previousNewPatients
                    ),
                ],

                'total_visits' => [
                    'value' => $visits,
                    'definition' => 'completed_appointments',
                    'comparison' => $this->comparison(
                        $visits,
                        $previousVisits
                    ),
                ],

                'satisfaction' => [
                    'value' => null,
                    'comparison' => null,
                    'available' => false,
                    'reason' => 'Feedback collection is not implemented yet.',
                ],
            ],

            'meta' => [
                'generated_at' => now()->toIso8601String(),
                'timezone' => config('app.timezone'),
            ],
        ]);
    }

private function comparison(int $current, int $previous): array
    {
        $difference = $current - $previous;

        if ($previous === 0) {
            $percent = $current === 0 ? 0.0 : null;
        } else {
            $percent = round(
                ($difference / $previous) * 100,
                1
            );
        }

        return [
            'current' => $current,
            'previous' => $previous,
            'difference' => $difference,
            'percent' => $percent,
            'direction' => $difference > 0
                ? 'up'
                : ($difference < 0 ? 'down' : 'flat'),
            'has_baseline' => $previous > 0,
        ];
    }

    public function patients()
    {
        $monthStart = Carbon::now()->startOfMonth();
        $nextMonth = $monthStart->copy()->addMonth();

        return response()->json([
            'total_patients' => Patient::count(),

            'new_this_month' => Patient::query()
                ->where('created_at', '>=', $monthStart)
                ->where('created_at', '<', $nextMonth)
                ->count(),

            'new_today' => Patient::whereDate(
                'created_at',
                today()
            )->count(),
        ]);
    }

    public function appointments()
    {
        return response()->json([
            'total' => Appointment::count(),

            'waiting' => Appointment::where(
                'status',
                'waiting'
            )->count(),

            'in_progress' => Appointment::where(
                'status',
                'in_progress'
            )->count(),

            'completed' => Appointment::where(
                'status',
                'completed'
            )->count(),

            'cancelled' => Appointment::where(
                'status',
                'cancelled'
            )->count(),
        ]);
    }

    public function revenue()
    {
        return response()->json([
            'total_revenue' => Payment::where(
                'is_refunded',
                false
            )->sum('amount'),

            'cash' => Payment::where(
                'payment_method',
                'cash'
            )
                ->where('is_refunded', false)
                ->sum('amount'),

            'card' => Payment::where(
                'payment_method',
                'card'
            )
                ->where('is_refunded', false)
                ->sum('amount'),
        ]);
    }

    public function pharmacy()
    {
        return response()->json([
            'total_medicines' => Medicine::count(),

            'low_stock' => Medicine::where(
                'quantity',
                '<',
                10
            )->count(),

            'total_stock' => Medicine::sum('quantity'),
        ]);
    }

    public function laboratory()
    {
        return response()->json([
            'total' => LabRequest::count(),

            'pending' => LabRequest::where(
                'status',
                'pending'
            )->count(),

            'sample_collected' => LabRequest::where(
                'status',
                'sample_collected'
            )->count(),

            'processing' => LabRequest::where(
                'status',
                'processing'
            )->count(),

            'completed' => LabRequest::where(
                'status',
                'completed'
            )->count(),
        ]);
    }

    public function radiology()
    {
        return response()->json([
            'total' => RadiologyRequest::count(),

            'pending' => RadiologyRequest::where(
                'status',
                'pending'
            )->count(),

            'scan_in_progress' => RadiologyRequest::where(
                'status',
                'scan_in_progress'
            )->count(),

            'report_pending' => RadiologyRequest::where(
                'status',
                'report_pending'
            )->count(),

            'completed' => RadiologyRequest::where(
                'status',
                'completed'
            )->count(),
        ]);
    }
}