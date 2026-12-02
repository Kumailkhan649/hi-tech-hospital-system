<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\InvoiceItem;
use App\Models\LabRequest;
use App\Models\Patient;
use App\Models\Payment;
use App\Models\RadiologyRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DailyAnalyticsController extends Controller
{
    private const CATEGORIES = [
        'consultation' => ['Consultations', 'General Medicine'],
        'lab_test' => ['Lab Tests', 'Laboratory'],
        'radiology' => ['Radiology', 'Radiology'],
        'pharmacy' => ['Pharmacy', 'Pharmacy'],
        'physiotherapy' => ['Physiotherapy', 'Physiotherapy'],
        'other' => ['Other Services', 'Other'],
    ];

    public function show(Request $request)
    {
        $validated = $request->validate([
            'date' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'scope' => ['sometimes', 'in:day,all'],
        ]);
        $allTime = ($validated['scope'] ?? 'day') === 'all';
        $start = Carbon::createFromFormat(
            '!Y-m-d',
            $validated['date'] ?? now()->toDateString(),
            config('app.timezone')
        );
        $end = $start->copy()->addDay();
        $previousStart = $start->copy()->subDay();
        $filter = static function ($query, string $column) use ($allTime, $start, $end) {
            return $allTime ? $query : $query
                ->where($column, '>=', $start)
                ->where($column, '<', $end);
        };
        $count = static fn (string $model) => (int) $filter($model::query(), 'created_at')->count();
        $patients = $count(Patient::class);
        $consultations = $count(Consultation::class);
        $labs = $count(LabRequest::class);
        $radiology = $count(RadiologyRequest::class);
        $paymentQuery = static fn () => $filter(Payment::query(), 'created_at')
            ->where('is_refunded', false);
        $collections = (float) $paymentQuery()->where('payment_method', '!=', 'free')->sum('amount');
        $previousCount = static fn (string $model) => $allTime ? null : (int) $model::query()
            ->where('created_at', '>=', $previousStart)
            ->where('created_at', '<', $start)
            ->count();
        $previousCollections = $allTime ? null : (float) Payment::query()
            ->where('created_at', '>=', $previousStart)
            ->where('created_at', '<', $start)
            ->where('is_refunded', false)
            ->where('payment_method', '!=', 'free')
            ->sum('amount');
        $hourly = $filter(Patient::query(), 'created_at')
            ->selectRaw('HOUR(created_at) AS hour_number, COUNT(*) AS total')
            ->groupByRaw('HOUR(created_at)')
            ->pluck('total', 'hour_number');
        $hours = [];
        for ($hour = 0; $hour < 24; $hour++) {
            $hours[] = [
                'hour' => sprintf('%02d:00', $hour),
                'value' => (int) ($hourly[$hour] ?? 0),
            ];
        }
        $invoiceQuery = InvoiceItem::query()
            ->join('invoices', 'invoices.id', '=', 'invoice_items.invoice_id');
        $billing = $filter($invoiceQuery, 'invoices.created_at')
            ->select('invoice_items.item_type')
            ->selectRaw('COUNT(*) AS item_count, COALESCE(SUM(invoice_items.amount), 0) AS gross_amount')
            ->groupBy('invoice_items.item_type')
            ->get()
            ->keyBy('item_type');
        $services = [];
        $grossTotal = 0;
        $itemsTotal = 0;
        foreach (self::CATEGORIES as $type => [$service, $department]) {
            $record = $billing->get($type);
            $gross = round((float) ($record?->gross_amount ?? 0), 2);
            $itemCount = (int) ($record?->item_count ?? 0);
            $services[] = [
                'item_type' => $type,
                'service' => $service,
                'department' => $department,
                'count' => $itemCount,
                'gross_billed' => $gross,
            ];
            $grossTotal += $gross;
            $itemsTotal += $itemCount;
        }
        $paymentGroups = $paymentQuery()
            ->select('payment_method')
            ->selectRaw('COUNT(*) AS transactions, COALESCE(SUM(amount), 0) AS total_amount')
            ->groupBy('payment_method')
            ->get()
            ->keyBy('payment_method');
        $paymentMethods = [];
        foreach (['cash', 'card', 'bank_transfer', 'insurance', 'reference', 'free'] as $method) {
            $record = $paymentGroups->get($method);
            $paymentMethods[] = [
                'method' => $method,
                'transaction_count' => (int) ($record?->transactions ?? 0),
                'recorded_amount' => round((float) ($record?->total_amount ?? 0), 2),
                'included_in_collections' => $method !== 'free',
            ];
        }
        $appointments = $filter(Appointment::query(), 'appointment_date')
            ->select('status')
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');
        $metric = static function (int|float $value, int|float|null $previous) {
            $difference = $previous === null ? null : round($value - $previous, 2);
            return [
                'value' => $value,
                'previous_day' => $previous,
                'difference' => $difference,
                'percent_change' => $previous === null || $previous == 0
                    ? null
                    : round(($difference / $previous) * 100, 1),
                'comparison_available' => $previous !== null && $previous != 0,
            ];
        };
        return response()->json([
            'date' => $start->toDateString(),
            'scope' => $allTime ? 'all' : 'day',
            'timezone' => config('app.timezone'),
            'generated_at' => now()->toIso8601String(),
            'summary' => [
                'patients_total_all_time' => Patient::count(),
                'new_patients' => $metric($patients, $previousCount(Patient::class)),
                'consultations' => $metric($consultations, $previousCount(Consultation::class)),
                'lab_tests' => $metric($labs, $previousCount(LabRequest::class)),
                'radiology_scans' => $metric($radiology, $previousCount(RadiologyRequest::class)),
                'recorded_collections' => $metric(round($collections, 2), $previousCollections),
            ],
            'patient_registration_flow' => [
                'metric' => $allTime ? 'all_registrations_by_hour_of_day' : 'new_patient_registrations_by_hour',
                'series' => $hours,
            ],
            'service_billing' => [
                'basis' => $allTime ? 'gross_invoice_items_all_time' : 'gross_invoice_items_on_invoices_created_on_date',
                'gross_before_invoice_discounts' => round($grossTotal, 2),
                'item_count' => $itemsTotal,
                'rows' => $services,
            ],
            'payments' => [
                'basis' => $allTime ? 'all_payments_excluding_refunds_and_waivers' : 'payments_received_on_date_excluding_refunds_and_waivers',
                'recorded_collections' => round($collections, 2),
                'free_waiver_amount' => round((float) ($paymentGroups->get('free')?->total_amount ?? 0), 2),
                'by_method' => $paymentMethods,
            ],
            'appointments' => [
                'basis' => $allTime ? 'all_appointments_current_status' : 'appointment_date_and_current_status',
                'total' => (int) $appointments->sum(),
                'waiting' => (int) ($appointments['waiting'] ?? 0),
                'in_progress' => (int) ($appointments['in_progress'] ?? 0),
                'completed' => (int) ($appointments['completed'] ?? 0),
                'cancelled' => (int) ($appointments['cancelled'] ?? 0),
            ],
            'notes' => [
                'Patient flow represents registration hours, not visits.',
                'Service amounts are gross invoice items before invoice-level discounts, not collections.',
                'Collections exclude refunded and free/waived payments.',
                'Refunds have no separate refund date in this schema; historical totals can change.',
                'Service categories are invoice item types, not verified clinical departments.',
            ],
        ]);
    }
}
