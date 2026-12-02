<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medicine;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MedicineCatalogDetailsController extends Controller
{
    private function linkedSource(Medicine $medicine): ?object
    {
        if (!Schema::hasTable('madison_medicine_candidates')) {
            return null;
        }

        $id = DB::table('medicine_stock_movements')
            ->where('medicine_id', $medicine->id)
            ->where('movement_type', 'catalog_import')
            ->where('note', 'MADISON_ORIGINAL_998_V1')
            ->whereNotNull('reference_id')
            ->orderByDesc('id')
            ->value('reference_id');

        return $id ? DB::table('madison_medicine_candidates')->where('id', $id)->first() : null;
    }

    private function sourcePayload(?object $source): ?array
    {
        if (!$source) return null;

        return [
            'id' => $source->id,
            'source_pdf' => $source->source_pdf,
            'screenshot' => $source->screenshot,
            'source_row' => $source->source_row,
            'source_kind' => $source->source_kind,
            'review_status' => $source->review_status,
            'review_flags' => $source->review_flags,
        ];
    }

    public function show(Medicine $medicine): JsonResponse
    {
        return response()->json([
            'medicine' => $medicine,
            'source' => $this->sourcePayload($this->linkedSource($medicine)),
        ]);
    }

    public function update(Request $request, Medicine $medicine): JsonResponse
    {
        $input = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'type' => ['nullable', 'string', 'max:100'],
            'sale_price' => ['required', 'numeric', 'min:0', 'max:99999999.99', 'decimal:0,2'],
            'source_pdf' => ['sometimes', 'required', 'string', 'max:255'],
            'screenshot' => ['sometimes', 'required', 'integer', 'between:0,65535'],
            'source_row' => ['sometimes', 'required', 'integer', 'between:0,65535'],
            'source_kind' => ['sometimes', 'required', Rule::in(['ocr_candidate', 'visual_transcription'])],
            'review_status' => ['sometimes', 'required', Rule::in(['pending', 'needs_review', 'verified', 'rejected'])],
            'review_flags' => ['nullable', 'string', 'max:20000'],
        ]);

        [$updated, $source] = DB::transaction(function () use ($medicine, $input) {
            $record = Medicine::query()->lockForUpdate()->findOrFail($medicine->id);
            $source = $this->linkedSource($record);
            $type = trim((string) ($input['type'] ?? ''));

            // Keep stock, batch, expiry, purchase price and brand unchanged.
            // The dedicated Receive Stock endpoint records quantity changes.
            $oldCategory = $record->category;
            $oldUnit = $record->unit;
            $record->name = trim($input['name']);
            $record->category = $type !== '' ? $type : null;
            if (($oldUnit === $oldCategory) || !$oldUnit) {
                $record->unit = $type !== '' ? $type : null;
            }
            $record->sale_price = $input['sale_price'];
            $record->save();

            if ($source) {
                foreach (['source_pdf', 'screenshot', 'source_row', 'source_kind', 'review_status'] as $required) {
                    if (!array_key_exists($required, $input)) {
                        throw ValidationException::withMessages([$required => ['Original source information is required.']]);
                    }
                }
                $source = DB::table('madison_medicine_candidates')
                    ->where('id', $source->id)->lockForUpdate()->first();
                if (!$source || $source->review_status === 'deleted') {
                    throw ValidationException::withMessages(['source_pdf' => ['Original source record is unavailable.']]);
                }
                $duplicate = DB::table('madison_medicine_candidates')
                    ->where('id', '<>', $source->id)
                    ->where('source_pdf', trim($input['source_pdf']))
                    ->where('screenshot', $input['screenshot'])
                    ->where('source_row', $input['source_row'])
                    ->where('source_kind', $input['source_kind'])
                    ->exists();
                if ($duplicate) {
                    throw ValidationException::withMessages(['source_pdf' => ['Another source entry has this location.']]);
                }
                $price = number_format((float) $input['sale_price'], 2, '.', '');
                DB::table('madison_medicine_candidates')->where('id', $source->id)->update([
                    'source_pdf' => trim($input['source_pdf']),
                    'source_row' => (int) $input['source_row'],
                    'screenshot' => (int) $input['screenshot'],
                    'source_kind' => $input['source_kind'],
                    'review_status' => $input['review_status'],
                    'review_flags' => $input['review_flags'] ?? null,
                    'medicine_name_source' => trim($input['name']),
                    'medicine_type_source' => $type !== '' ? $type : null,
                    'sale_price' => $price,
                    'sale_price_text' => $price,
                    'updated_at' => now(),
                ]);
                $source = DB::table('madison_medicine_candidates')->where('id', $source->id)->first();
            }

            return [$record->fresh(), $source];
        }, 3);

        return response()->json([
            'message' => 'Medicine catalog details updated.',
            'medicine' => $updated,
            'source' => $this->sourcePayload($source),
        ]);
    }
}