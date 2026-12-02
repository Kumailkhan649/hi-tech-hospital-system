<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SuperAdminNotificationCenterController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if ($request->user()?->role?->slug !== 'super-admin') {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $filters = $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'category' => ['nullable', Rule::in(['all', 'patient', 'appointment', 'laboratory', 'radiology', 'billing', 'pharmacy', 'physiotherapy', 'staff', 'settings'])],
            'status' => ['nullable', Rule::in(['all', 'unread', 'read'])],
            'period' => ['nullable', Rule::in(['all', 'today', '7d', '30d'])],
        ]);

        $query = DB::table('notifications')->select([
            'id', 'notifiable_type', 'notifiable_id', 'data', 'read_at', 'created_at',
        ]);

        if (($filters['category'] ?? 'all') === 'billing') {
            $query->whereIn('data->category', ['billing', 'payment']);
        } elseif (($filters['category'] ?? 'all') !== 'all') {
            $query->where('data->category', $filters['category']);
        }

        if (($filters['status'] ?? 'all') === 'unread') {
            $query->whereNull('read_at');
        } elseif (($filters['status'] ?? 'all') === 'read') {
            $query->whereNotNull('read_at');
        }

        switch ($filters['period'] ?? 'all') {
            case 'today':
                $query->where('created_at', '>=', now()->startOfDay());
                break;
            case '7d':
                $query->where('created_at', '>=', now()->subDays(7));
                break;
            case '30d':
                $query->where('created_at', '>=', now()->subDays(30));
                break;
        }

        $records = $query->orderByDesc('created_at')->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 20));

        return response()->json([
            'notifications' => $records,
            'access' => 'super-admin',
        ]);
    }
}
