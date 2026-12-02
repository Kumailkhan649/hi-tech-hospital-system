<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medicine;
use App\Models\MedicineStockMovement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MedicineController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max($request->integer('per_page', 20), 1), 100);
        $query = Medicine::query();
        $search = trim((string) $request->input('search', ''));

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('batch_number', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category') && $request->input('category') !== 'all') {
            $query->where('category', $request->input('category'));
        }

        if ($request->filled('batch') && $request->input('batch') !== 'all') {
            $query->where('batch_number', $request->input('batch'));
        }

        if ($request->boolean('low_stock')) {
            $query->where('quantity', '<', 10);
        }

        if ($request->boolean('expired')) {
            $query->whereDate('expiry_date', '<', now()->toDateString());
        }

        if ($request->boolean('expiring_soon')) {
            $query->whereBetween('expiry_date', [now()->toDateString(), now()->copy()->addDays(30)->toDateString()]);
        }

        switch ($request->input('stock_status')) {
            case 'in':
                $query->where('quantity', '>=', 10);
                break;
            case 'low':
                $query->whereBetween('quantity', [1, 9]);
                break;
            case 'out':
                $query->where('quantity', '<=', 0);
                break;
        }

        if ($request->input('expiry_status') === 'expired') {
            $query->whereDate('expiry_date', '<', now()->toDateString());
        } elseif ($request->input('expiry_status') === 'soon') {
            $query->whereBetween('expiry_date', [now()->toDateString(), now()->copy()->addDays(30)->toDateString()]);
        }

        $allowedSorts = ['name', 'category', 'quantity', 'sale_price', 'expiry_date', 'batch_number'];
        $sort = in_array($request->input('sort'), $allowedSorts, true) ? $request->input('sort') : 'name';
        $direction = $request->input('direction') === 'desc' ? 'desc' : 'asc';
        $medicines = $query->orderBy($sort, $direction)->orderBy('id')->paginate($perPage);
        $today = now()->toDateString();
        $soon = now()->copy()->addDays(30)->toDateString();

        return response()->json(array_merge($medicines->toArray(), [
            'stats' => [
                'total' => Medicine::query()->count(),
                'in_stock' => Medicine::query()->where('quantity', '>=', 10)->count(),
                'low_stock' => Medicine::query()->whereBetween('quantity', [1, 9])->count(),
                'out_of_stock' => Medicine::query()->where('quantity', '<=', 0)->count(),
                'expired' => Medicine::query()->whereDate('expiry_date', '<', $today)->count(),
                'expiring_soon' => Medicine::query()->whereBetween('expiry_date', [$today, $soon])->count(),
            ],
            'filters' => [
                'categories' => Medicine::query()->whereNotNull('category')->where('category', '<>', '')->distinct()->orderBy('category')->pluck('category'),
                'batches' => Medicine::query()->whereNotNull('batch_number')->where('batch_number', '<>', '')->distinct()->orderBy('batch_number')->pluck('batch_number'),
            ],
        ]));
    }

    // HITECH_SOURCE_MEDICINE_ROW_SELECTION_V1
    public function fromOriginalSource(int $sourceId)
    {
        abort_if($sourceId < 1, 404);

        $medicineId = DB::table('medicine_stock_movements')
            ->where('movement_type', 'catalog_import')
            ->where('reference_id', $sourceId)
            ->where('note', 'MADISON_ORIGINAL_998_V1')
            ->value('medicine_id');

        abort_unless(
            $medicineId,
            404,
            'Imported medicine not found.'
        );

        $medicine = Medicine::query()->findOrFail($medicineId);

        return response()->json([
            'medicine' => $medicine
        ]);
    }

    // HITECH_DISPENSING_SAVED_SETTINGS_V2: persistent medicine price/expiry from dispensing.
    public function updateDispensingSettings(Request $request, Medicine $medicine)
    {
        $data = $request->validate([
            'sale_price' => ['required', 'numeric', 'decimal:0,2', 'min:0', 'max:999999.99'],
            'expiry_date' => ['present', 'nullable', 'date_format:Y-m-d'],
        ]);

        $updated = DB::transaction(function () use ($medicine, $data) {
            $record = Medicine::query()->lockForUpdate()->findOrFail($medicine->id);
            $record->update([
                'sale_price' => $data['sale_price'],
                'expiry_date' => $data['expiry_date'],
            ]);
            return $record->fresh();
        });

        return response()->json([
            'message' => 'Medicine price and expiry saved to inventory.',
            'medicine' => $updated,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate($this->rules());
        $medicine = DB::transaction(function () use ($request, $validated) {
            $record = Medicine::create($validated);
            $this->writeMovement($record, 'created', 0, (int) $record->quantity, $request->user()?->id);
            return $record;
        });

        return response()->json(['message' => 'Medicine added successfully.', 'medicine' => $medicine], 201);
    }

    public function show(Medicine $medicine)
    {
        return response()->json(['medicine' => $medicine]);
    }

    public function update(Request $request, Medicine $medicine)
    {
        $validated = $request->validate($this->rules());
        $updated = DB::transaction(function () use ($request, $medicine, $validated) {
            $record = Medicine::query()->lockForUpdate()->findOrFail($medicine->id);
            $before = (int) $record->quantity;
            $record->update($validated);
            $after = (int) $record->quantity;
            if ($before !== $after) {
                $this->writeMovement($record, 'adjusted', $before, $after, $request->user()?->id);
            }
            return $record->fresh();
        });

        return response()->json(['message' => 'Medicine updated successfully.', 'medicine' => $updated]);
    }

    public function receiveStock(Request $request, Medicine $medicine)
    {
        $validated = $request->validate(['quantity' => ['required', 'integer', 'min:1', 'max:1000000']]);
        $updated = DB::transaction(function () use ($request, $medicine, $validated) {
            $record = Medicine::query()->lockForUpdate()->findOrFail($medicine->id);
            $before = (int) $record->quantity;
            $quantity = (int) $validated['quantity'];
            if ($before > 4294967295 - $quantity) {
                throw ValidationException::withMessages(['quantity' => ['Stock quantity exceeds the supported limit.']]);
            }
            $record->quantity = $before + $quantity;
            $record->save();
            $this->writeMovement($record, 'received', $before, (int) $record->quantity, $request->user()?->id);
            return $record->fresh();
        });

        return response()->json(['message' => 'Stock received successfully.', 'medicine' => $updated]);
    }

    public function history(Request $request, Medicine $medicine)
    {
        $perPage = min(max($request->integer('per_page', 20), 1), 100);
        return response()->json(MedicineStockMovement::query()
            ->with('actor:id,name')
            ->where('medicine_id', $medicine->id)
            ->orderByDesc('id')
            ->paginate($perPage));
    }

    public function destroy(Request $request, Medicine $medicine)
    {
        DB::transaction(function () use ($request, $medicine) {
            $record = Medicine::query()->lockForUpdate()->findOrFail($medicine->id);
            $this->writeMovement($record, 'removed', (int) $record->quantity, 0, $request->user()?->id, 'Medicine removed from inventory');
            $record->delete();
        });
        return response()->json(['message' => 'Medicine removed from inventory.']);
    }

    private function writeMovement(Medicine $medicine, string $type, int $before, int $after, ?int $userId, ?string $note = null): void
    {
        MedicineStockMovement::create([
            'medicine_id' => $medicine->id,
            'medicine_name' => $medicine->name,
            'batch_number' => $medicine->batch_number,
            'movement_type' => $type,
            'quantity_change' => $after - $before,
            'quantity_before' => $before,
            'quantity_after' => $after,
            'performed_by' => $userId,
            'note' => $note,
        ]);
    }

    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
'brand' => ['nullable', 'string', 'max:255'],
'manufacturer' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'unit' => ['nullable', 'string', 'max:50'],
            'quantity' => ['required', 'integer', 'min:0'],
            'purchase_price' => ['required', 'numeric', 'min:0'],
            'sale_price' => ['required', 'numeric', 'min:0'],
            'expiry_date' => ['nullable', 'date'],
            'batch_number' => ['nullable', 'string', 'max:100'],
        ];
    }
}
