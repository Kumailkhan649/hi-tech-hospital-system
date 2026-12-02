<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\HospitalNotificationAudience;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => ['nullable', Rule::in(['all', 'patient', 'appointment', 'laboratory', 'radiology', 'billing', 'pharmacy', 'physiotherapy', 'staff', 'settings'])],
            'status' => ['nullable', Rule::in(['all', 'unread', 'read'])],
            'period' => ['nullable', Rule::in(['all', 'today', '7d', '30d'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();
        if (!HospitalNotificationAudience::allowsFilter($user, $filters['category'] ?? 'all')) {
            return response()->json(['message' => 'Notification category is not available for your role.'], 403);
        }
        $query = $user->notifications();
        HospitalNotificationAudience::scope($query, $user);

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

        $page = $query->orderByDesc('created_at')->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 20));

        return response()->json([
            'notifications' => $page->items(),
            'unread_count' => $this->authorizedNotifications($user, true)->count(),
            'allowed_categories' => HospitalNotificationAudience::allowedFilters($user),
            'pagination' => [
                'page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    private function authorizedNotifications($user, bool $unread = false)
    {
        $query = $unread ? $user->unreadNotifications() : $user->notifications();
        HospitalNotificationAudience::scope($query, $user);
        return $query;
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json([
            'unread_count' => $this->authorizedNotifications($request->user(), true)->count(),
            'allowed_categories' => HospitalNotificationAudience::allowedFilters($request->user()),
        ]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $notification = $this->authorizedNotifications($request->user())->findOrFail($id);
        $notification->markAsRead();

        return response()->json([
            'message' => 'Notification marked as read.',
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        $this->authorizedNotifications($request->user(), true)->update([
            'read_at' => now(),
        ]);

        return response()->json([
            'message' => 'All notifications marked as read.',
        ]);
    }
}
