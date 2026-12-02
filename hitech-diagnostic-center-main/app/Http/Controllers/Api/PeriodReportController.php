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
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class PeriodReportController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $input = $request->validate([
            'period' => ['required', 'in:daily,weekly,monthly,yearly'],
            'date' => ['required', 'date_format:Y-m-d'],
        ]);

        $date = Carbon::createFromFormat('!Y-m-d', $input['date'], config('app.timezone'));

        $start = match ($input['period']) {
            'daily' => $date->copy()->startOfDay(),
            'weekly' => $date->copy()->startOfWeek(Carbon::MONDAY),
            'monthly' => $date->copy()->startOfMonth(),
            'yearly' => $date->copy()->startOfYear(),
        };

        $end = match ($input['period']) {
            'daily' => $start->copy()->addDay(),
            'weekly' => $start->copy()->addWeek(),
            'monthly' => $start->copy()->addMonth(),
            'yearly' => $start->copy()->addYear(),
        };

        $range = static fn ($query, string $column) => $query
            ->where($column, '>=', $start)
            ->where($column, '<', $end);

        $count = static fn (string $model): int => (int) $range(
            $model::query(),
            'created_at'
        )->count();

        $billing = $range(
            InvoiceItem::query()->join(
                'invoices',
                'invoices.id',
                '=',
                'invoice_items.invoice_id'
            ),
            'invoices.created_at'
        )
            ->select('invoice_items.item_type')
            ->selectRaw('COUNT(*) AS item_count, COALESCE(SUM(invoice_items.amount), 0) AS gross_amount')
            ->groupBy('invoice_items.item_type')
            ->get()
            ->keyBy('item_type');

        $categories = [
            'consultation' => ['Consultations', 'General Medicine'],
            'lab_test' => ['Lab Tests', 'Laboratory'],
            'radiology' => ['Radiology', 'Radiology'],
            'pharmacy' => ['Pharmacy', 'Pharmacy'],
            'physiotherapy' => ['Physiotherapy', 'Physiotherapy'],
            'other' => ['Other Services', 'Other'],
        ];

        $services = [];
        $gross = 0.0;
        $items = 0;

        foreach ($categories as $type => [$name, $department]) {
            $record = $billing->get($type);
            $amount = round((float) ($record?->gross_amount ?? 0), 2);
            $quantity = (int) ($record?->item_count ?? 0);

            $services[] = [
                'item_type' => $type,
                'service' => $name,
                'department' => $department,
                'count' => $quantity,
                'gross_billed' => $amount,
            ];

            $gross += $amount;
            $items += $quantity;
        }

        $groupedPayments = $range(Payment::query(), 'created_at')
            ->where('is_refunded', false)
            ->select('payment_method')
            ->selectRaw('COUNT(*) AS transactions, COALESCE(SUM(amount), 0) AS total_amount')
            ->groupBy('payment_method')
            ->get()
            ->keyBy('payment_method');

        $methods = [];
        $collections = 0.0;

        foreach (['cash', 'card', 'bank_transfer', 'insurance', 'reference', 'free'] as $method) {
            $record = $groupedPayments->get($method);
            $amount = round((float) ($record?->total_amount ?? 0), 2);
            $included = $method !== 'free';

            if ($included) {
                $collections += $amount;
            }

            $methods[] = [
                'method' => $method,
                'transaction_count' => (int) ($record?->transactions ?? 0),
                'recorded_amount' => $amount,
                'included_in_collections' => $included,
            ];
        }

        $appointments = $range(Appointment::query(), 'appointment_date')
            ->select('status')
            ->selectRaw('COUNT(*) AS total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $metric = static fn (int|float $value): array => [
            'value' => $value,
            'previous_day' => null,
            'difference' => null,
            'percent_change' => null,
            'comparison_available' => false,
        ];

        return response()->json([
            'period' => $input['period'],
            'date' => $input['date'],
            'date_from' => $start->toDateString(),
            'date_to' => $end->copy()->subDay()->toDateString(),
            'timezone' => config('app.timezone'),
            'generated_at' => now()->toIso8601String(),
            'summary' => [
                'patients_total_all_time' => Patient::count(),
                'new_patients' => $metric($count(Patient::class)),
                'consultations' => $metric($count(Consultation::class)),
                'lab_tests' => $metric($count(LabRequest::class)),
                'radiology_scans' => $metric($count(RadiologyRequest::class)),
                'recorded_collections' => $metric(round($collections, 2)),
            ],
            'service_billing' => [
                'basis' => 'gross_invoice_items_for_invoices_created_in_period',
                'gross_before_invoice_discounts' => round($gross, 2),
                'item_count' => $items,
                'rows' => $services,
            ],
            'payments' => [
                'basis' => 'payments_created_in_period_excluding_refunds_and_waivers',
                'recorded_collections' => round($collections, 2),
                'free_waiver_amount' => round((float) ($groupedPayments->get('free')?->total_amount ?? 0), 2),
                'by_method' => $methods,
            ],
            'appointments' => [
                'basis' => 'appointment_date_and_current_status',
                'total' => (int) $appointments->sum(),
                'waiting' => (int) ($appointments['waiting'] ?? 0),
                'in_progress' => (int) ($appointments['in_progress'] ?? 0),
                'completed' => (int) ($appointments['completed'] ?? 0),
                'cancelled' => (int) ($appointments['cancelled'] ?? 0),
            ],
            'notes' => [
                'Gross billed amounts are not collected payments.',
                'Collections exclude refunded and free/waived payments.',
                'Later refunds can change historical totals.',
                'Appointment statuses reflect current saved values.',
                'This is a live report, not an archived snapshot.',
            ],
        ]);
    }
}
