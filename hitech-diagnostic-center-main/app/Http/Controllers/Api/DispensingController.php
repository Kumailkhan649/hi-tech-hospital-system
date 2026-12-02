<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DispensedMedicineResource;
use App\Models\DispensedMedicine;
use App\Models\Medicine;
use App\Models\MedicineStockMovement;
use App\Models\Prescription;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DispensingController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max($request->integer('per_page', 20), 1), 100);

        $query = DispensedMedicine::with([
            'medicine',
            'patient',
            'dispensedBy',
            'prescription.consultation',
        ]);

        if ($request->filled('patient_id')) {
            $query->where('patient_id', $request->integer('patient_id'));
        }

        if ($request->filled('prescription_id')) {
            $query->where('prescription_id', $request->integer('prescription_id'));
        }

        if ($request->filled('medicine_id')) {
            $query->where('medicine_id', $request->integer('medicine_id'));
        }

        return DispensedMedicineResource::collection(
            $query->latest()->paginate($perPage)
        );
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'prescription_id' => ['nullable', 'integer', 'exists:prescriptions,id'],
            'medicine_id' => ['required', 'integer', 'exists:medicines,id'],
            'patient_id' => ['required', 'integer', 'exists:patients,id'],
            'quantity_dispensed' => ['required', 'integer', 'min:1'],
        ]);

        $record = DB::transaction(function () use ($validated, $request) {
            $medicine = Medicine::query()
                ->lockForUpdate()
                ->findOrFail($validated['medicine_id']);

            if (
                $medicine->expiry_date &&
                $medicine->expiry_date->isBefore(now()->startOfDay())
            ) {
                throw ValidationException::withMessages([
                    'medicine_id' => 'This medicine has expired and cannot be dispensed.',
                ]);
            }

            $quantity = (int) $validated['quantity_dispensed'];

            if ((int) $medicine->quantity < $quantity) {
                throw ValidationException::withMessages([
                    'quantity_dispensed' => 'Insufficient stock. Available: ' . $medicine->quantity,
                ]);
            }

            if (!empty($validated['prescription_id'])) {
                $prescription = Prescription::with('consultation')
                    ->findOrFail($validated['prescription_id']);

                $prescriptionPatientId = $prescription->consultation?->patient_id;

                if (
                    !$prescriptionPatientId ||
                    (int) $prescriptionPatientId !== (int) $validated['patient_id']
                ) {
                    throw ValidationException::withMessages([
                        'prescription_id' => 'This prescription does not belong to the selected patient.',
                    ]);
                }

                if (
                    $prescription->medicine_id &&
                    (int) $prescription->medicine_id !== (int) $medicine->id
                ) {
                    throw ValidationException::withMessages([
                        'medicine_id' => 'The selected medicine does not match the prescription.',
                    ]);
                }
            }

            $before = (int) $medicine->quantity;
            $after = $before - $quantity;
            $total = round((float) $medicine->sale_price * $quantity, 2);

            $medicine->decrement('quantity', $quantity);

            $record = DispensedMedicine::create([
                'prescription_id' => $validated['prescription_id'] ?? null,
                'medicine_id' => $medicine->id,
                'patient_id' => $validated['patient_id'],
                'quantity_dispensed' => $quantity,
                'total_price' => $total,
                'dispensed_by' => $request->user()->id,
            ]);

            MedicineStockMovement::create([
                'medicine_id' => $medicine->id,
                'medicine_name' => $medicine->name,
                'batch_number' => $medicine->batch_number,
                'movement_type' => 'dispensed',
                'quantity_change' => -$quantity,
                'quantity_before' => $before,
                'quantity_after' => $after,
                'performed_by' => $request->user()->id,
                'reference_id' => $record->id,
                'note' => 'Dispensed to patient #' . $validated['patient_id'],
            ]);

            return $record;
        });

        return response()->json(
            new DispensedMedicineResource(
                $record->load([
                    'medicine',
                    'patient',
                    'dispensedBy',
                    'prescription.consultation',
                ])
            ),
            201
        );
    }

    public function batch(Request $request)
    {
        $validated = $request->validate([
            'patient_id' => [
                'required',
                'integer',
                'exists:patients,id',
            ],
            'items' => [
                'required',
                'array',
                'min:1',
                'max:50',
            ],
            'items.*.medicine_id' => [
                'required',
                'integer',
                'distinct',
                'exists:medicines,id',
            ],
            'items.*.quantity_dispensed' => [
                'required',
                'integer',
                'min:1',
                'max:1000000',
            ],
            'items.*.prescription_id' => [
                'nullable',
                'integer',
                'exists:prescriptions,id',
            ],
        ]);

        $records = DB::transaction(function () use ($validated, $request) {
            $patientId = (int) $validated['patient_id'];
            $items = $validated['items'];

            $medicineIds = array_map(
                fn ($item) => (int) $item['medicine_id'],
                $items
            );

            $medicines = Medicine::query()
                ->whereIn('id', $medicineIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $prescriptionIds = collect($items)
                ->pluck('prescription_id')
                ->filter()
                ->unique()
                ->values()
                ->all();

            $prescriptions = Prescription::query()
                ->whereIn('id', $prescriptionIds)
                ->with('consultation')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $prepared = [];

            foreach ($items as $index => $item) {
                $medicineId = (int) $item['medicine_id'];
                $quantity = (int) $item['quantity_dispensed'];
                $prescriptionId = $item['prescription_id'] ?? null;

                $medicine = $medicines->get($medicineId);

                if (!$medicine) {
                    throw ValidationException::withMessages([
                        "items.$index.medicine_id" => 'Medicine was not found.',
                    ]);
                }

                if (
                    $medicine->expiry_date &&
                    $medicine->expiry_date->isBefore(now()->startOfDay())
                ) {
                    throw ValidationException::withMessages([
                        "items.$index.medicine_id" => $medicine->name . ' has expired.',
                    ]);
                }

                if ((int) $medicine->quantity < $quantity) {
                    throw ValidationException::withMessages([
                        "items.$index.quantity_dispensed" =>
                            'Insufficient stock for ' . $medicine->name .
                            '. Available: ' . $medicine->quantity .
                            ', requested: ' . $quantity . '.',
                    ]);
                }

                if ($prescriptionId) {
                    $prescription = $prescriptions->get((int) $prescriptionId);

                    if (!$prescription) {
                        throw ValidationException::withMessages([
                            "items.$index.prescription_id" => 'Prescription was not found.',
                        ]);
                    }

                    if (
                        !$prescription->consultation ||
                        (int) $prescription->consultation->patient_id !== $patientId
                    ) {
                        throw ValidationException::withMessages([
                            "items.$index.prescription_id" =>
                                'Prescription does not belong to the selected patient.',
                        ]);
                    }

                    if (
                        !$prescription->medicine_id ||
                        (int) $prescription->medicine_id !== $medicineId
                    ) {
                        throw ValidationException::withMessages([
                            "items.$index.medicine_id" =>
                                'Medicine does not match the selected prescription.',
                        ]);
                    }
                }

                $prepared[] = [
                    'medicine' => $medicine,
                    'quantity' => $quantity,
                    'prescription_id' => $prescriptionId,
                ];
            }

            $created = collect();

            foreach ($prepared as $item) {
                $medicine = $item['medicine'];
                $quantity = $item['quantity'];
                $before = (int) $medicine->quantity;
                $after = $before - $quantity;

                $totalPrice = round(
                    (float) $medicine->sale_price * $quantity,
                    2
                );

                $medicine->decrement('quantity', $quantity);

                $record = DispensedMedicine::create([
                    'prescription_id' => $item['prescription_id'],
                    'medicine_id' => $medicine->id,
                    'patient_id' => $patientId,
                    'quantity_dispensed' => $quantity,
                    'total_price' => $totalPrice,
                    'dispensed_by' => $request->user()->id,
                ]);

                MedicineStockMovement::create([
                    'medicine_id' => $medicine->id,
                    'medicine_name' => $medicine->name,
                    'batch_number' => $medicine->batch_number,
                    'movement_type' => 'dispensed',
                    'quantity_change' => -$quantity,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'performed_by' => $request->user()->id,
                    'reference_id' => $record->id,
                    'note' => 'Dispensed to patient #' . $patientId,
                ]);

                $created->push($record);
            }

            return $created;
        });

        $records->each(function ($record) {
            $record->load([
                'medicine',
                'patient',
                'dispensedBy',
                'prescription.consultation',
            ]);
        });

        return DispensedMedicineResource::collection($records)
            ->additional([
                'message' => 'All selected medicines dispensed successfully.',
                'items_count' => $records->count(),
            ])
            ->response()
            ->setStatusCode(201);
    }
}
