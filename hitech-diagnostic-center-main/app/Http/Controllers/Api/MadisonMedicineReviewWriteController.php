<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MadisonMedicineReviewWriteController extends Controller
{
    public function update(Request $request, int $id): JsonResponse
    {
        $values = $request->validate([
            'source_pdf' => ['required', 'string', 'max:255'],
            'screenshot' => ['required', 'integer', 'between:0,65535'],
            'source_row' => ['required', 'integer', 'between:0,65535'],
            'medicine_name_source' => ['required', 'string', 'max:2000'],
            'medicine_type_source' => ['nullable', 'string', 'max:100'],
            'sale_price' => ['nullable', 'numeric', 'between:0,99999999.99', 'decimal:0,2'],
            'source_kind' => ['required', Rule::in(['ocr_candidate', 'visual_transcription'])],
            'review_status' => ['required', Rule::in(['pending', 'needs_review', 'verified', 'rejected'])],
            'review_flags' => ['nullable', 'string', 'max:20000'],
        ]);

        if (!Schema::hasTable('madison_medicine_candidates')) {
            return response()->json(['message' => 'Madison staging catalog is not available.'], 503);
        }

        return DB::transaction(function () use ($request, $values, $id) {
            $table = DB::table('madison_medicine_candidates');
            $existing = $table->where('id', $id)->lockForUpdate()->first();

            if (!$existing || $existing->review_status === 'deleted') {
                return response()->json(['message' => 'This review record no longer exists.'], 404);
            }

            if ($existing->review_status === 'imported_verified') {
                return response()->json(['message' => 'Already imported records cannot be modified here.'], 409);
            }

            $duplicate = DB::table('madison_medicine_candidates')
                ->where('id', '<>', $id)
                ->where('source_kind', $values['source_kind'])
                ->where('source_pdf', trim($values['source_pdf']))
                ->where('screenshot', $values['screenshot'])
                ->where('source_row', $values['source_row'])
                ->exists();

            if ($duplicate) {
                throw ValidationException::withMessages([
                    'source_pdf' => ['This source and extraction combination already exists.'],
                ]);
            }

            $price = array_key_exists('sale_price', $values) && $values['sale_price'] !== null && $values['sale_price'] !== ''
                ? number_format((float) $values['sale_price'], 2, '.', '')
                : null;

            $changes = [
                'source_pdf' => trim($values['source_pdf']),
                'screenshot' => (int) $values['screenshot'],
                'source_row' => (int) $values['source_row'],
                'medicine_name_source' => trim($values['medicine_name_source']),
                'medicine_type_source' => $this->clean($values['medicine_type_source'] ?? null),
                'sale_price' => $price,
                'sale_price_text' => $price,
                'source_kind' => $values['source_kind'],
                'review_status' => $values['review_status'],
                'review_flags' => $this->clean($values['review_flags'] ?? null),
                'updated_at' => now(),
            ];

            $table->where('id', $id)->update($changes);
            $updated = DB::table('madison_medicine_candidates')->where('id', $id)->first();

            Log::info('Madison medicine review record updated', [
                'record_id' => $id,
                'actor_id' => $request->user()?->id,
                'old_values' => (array) $existing,
                'new_values' => (array) $updated,
            ]);

            return response()->json([
                'message' => 'Medicine source record updated.',
                'record' => $updated,
                'inventory_changed' => false,
            ]);
        });
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if (!Schema::hasTable('madison_medicine_candidates')) {
            return response()->json(['message' => 'Madison staging catalog is not available.'], 503);
        }

        return DB::transaction(function () use ($request, $id) {
            $table = DB::table('madison_medicine_candidates');
            $existing = $table->where('id', $id)->lockForUpdate()->first();

            if (!$existing || $existing->review_status === 'deleted') {
                return response()->json(['message' => 'This review record no longer exists.'], 404);
            }

            if ($existing->review_status === 'imported_verified') {
                return response()->json(['message' => 'Imported medicine source records cannot be deleted here.'], 409);
            }

            $table->where('id', $id)->update([
                'review_status' => 'deleted',
                'updated_at' => now(),
            ]);

            Log::info('Madison medicine review record archived', [
                'record_id' => $id,
                'actor_id' => $request->user()?->id,
                'original_values' => (array) $existing,
            ]);

            return response()->json([
                'message' => 'Medicine source record removed from review list. Original staging data retained.',
                'inventory_changed' => false,
            ]);
        });
    }

    private function clean(?string $value): ?string
    {
        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
