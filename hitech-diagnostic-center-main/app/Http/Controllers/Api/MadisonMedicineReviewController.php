<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MadisonMedicineReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
            'sort' => 'nullable|in:source,name_asc,name_desc,price_asc,price_desc,numeric_asc,numeric_desc',
        ]);

        if (!Schema::hasTable('madison_medicine_candidates')) {
            return response()->json([
                'message' => 'Medicine staging catalog is not available.',
            ], 503);
        }

        $query = DB::table('madison_medicine_candidates')
            ->where('review_status', '<>', 'deleted')
            ->select([
                'id',
                'source_kind',
                'source_pdf',
                'screenshot',
                'source_row',
                'medicine_type_source',
                'medicine_name_source',
                'sale_price',
                'review_flags',
                'review_status',
            ]);

        $search = trim($validated['search'] ?? '');

        if ($search !== '') {
            $query->where('medicine_name_source', 'like', '%' . $search . '%');
        }

                $sortMode = $validated['sort'] ?? 'source';
        if ($sortMode === 'source') {
            $query->orderByRaw("CASE WHEN source_kind = 'visual_transcription' THEN 0 ELSE 1 END")
                ->orderBy('id');
        } else {
            $sortField = match (true) {
                str_starts_with($sortMode, 'name_') => 'medicine_name_source',
                str_starts_with($sortMode, 'price_') => 'sale_price',
                default => 'id',
            };
            $sortDirection = str_ends_with($sortMode, '_desc') ? 'desc' : 'asc';
            if ($sortField === 'sale_price') {
                $query->orderByRaw('sale_price IS NULL');
            }
            $query->orderBy($sortField, $sortDirection)->orderBy('id');
        }
return response()->json([
            'review_only' => true,
            'inventory_enabled' => false,
            'total_source_candidates' => DB::table('madison_medicine_candidates')->where('review_status', '<>', 'deleted')->count(),
            'records' => $query
                
                ->paginate((int) ($validated['per_page'] ?? 25)),
        ]);
    }
}