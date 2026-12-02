<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class InvestigationCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => 'nullable|string|max:100',
            'per_page' => 'nullable|integer|min:1|max:100',
            'include_unapproved' => 'nullable|boolean',
        ]);

        $role = $request->user()?->role?->slug;

        $canReview = in_array($role, [
            'admin',
            'manager',
            'super-admin',
        ], true);

        if (!Schema::hasTable('investigation_catalog_entries')) {
            return response()->json([
                'message' => 'Investigation catalog is not configured yet.',
            ], 503);
        }
        $query = DB::table('investigation_catalog_entries')
            ->select([
                'id',
                'source_document',
                'source_row_number',
                'test_name_source',
                'category_source',
                'unit_source',
                'price_source',
                'price',
                'specimen_source',
                'turnaround_time_source',
                'service_type',
                'review_flags',
                'is_approved',
            ]);

        if (!$canReview || !$request->boolean('include_unapproved')) {
            $query->where('is_approved', true);
        }

        if (!empty($validated['search'])) {
            $query->where(
                'test_name_source',
                'like',
                '%' . trim($validated['search']) . '%'
            );
        }

        $perPage = (int) ($validated['per_page'] ?? 30);

        return response()->json([
            'catalog' => $query
                ->orderBy('source_row_number')
                ->paginate($perPage),
        ]);
    }
}