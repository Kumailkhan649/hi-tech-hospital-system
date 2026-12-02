<?php

namespace App\Support;

use App\Models\User;

/** Restrict every notification operation by the recipient's CURRENT role. */
final class HospitalNotificationAudience
{
    /** Actual notification recipients, not a list of every module a role can open. */
    private const CATEGORIES = [
        'super-admin' => ['patient', 'appointment', 'laboratory', 'radiology', 'billing', 'payment', 'pharmacy', 'physiotherapy', 'staff', 'settings'],
        'admin' => ['patient', 'appointment', 'laboratory', 'radiology', 'billing', 'payment', 'physiotherapy', 'staff', 'settings'],
        'manager' => ['patient', 'appointment', 'laboratory', 'radiology', 'billing', 'payment', 'physiotherapy', 'settings'],
        'receptionist' => ['patient', 'appointment'],
        'cashier' => ['billing', 'payment'],
        'doctor' => ['appointment', 'laboratory', 'radiology', 'physiotherapy', 'pharmacy', 'staff'],
        'laboratory_assistant' => ['laboratory'],
        'pharmacist' => ['pharmacy'],
        'pharmacy_assistant' => ['pharmacy'],
        'radiology_technician' => ['radiology'],
        'radiologist' => ['radiology'],
        'physiotherapist' => ['physiotherapy'],
        'private_patient_viewer' => [],
    ];

    /** API-facing category choices; billing is a combined billing/payment filter. */
    private const FILTERS = ['patient', 'appointment', 'laboratory', 'radiology', 'billing', 'pharmacy', 'physiotherapy', 'staff', 'settings'];

    public static function allowedFilters(User $user): array
    {
        $role = (string) ($user->role?->slug ?? '');
        if ($user->status !== 'active') return [];
        $categories = self::CATEGORIES[$role] ?? [];
        return array_values(array_filter(self::FILTERS, static function (string $filter) use ($categories): bool {
            if ($filter === 'billing') {
                return in_array('billing', $categories, true) || in_array('payment', $categories, true);
            }
            return in_array($filter, $categories, true);
        }));
    }

    public static function allowsFilter(User $user, string $filter): bool
    {
        $role = (string) ($user->role?->slug ?? '');
        if ($user->status !== 'active' || !array_key_exists($role, self::CATEGORIES)) return false;
        if (!self::CATEGORIES[$role]) return false;
        return $filter === 'all' || in_array($filter, self::allowedFilters($user), true);
    }

    public static function scope($query, User $user): void
    {
        $role = (string) ($user->role?->slug ?? '');
        if ($user->status !== 'active' || $role === '') {
            $query->whereRaw('1 = 0');
            return;
        }

        // Super Admin can see their own alerts, plus the separate authorized
        // global audit endpoint. Normal notification endpoints are still per-user.
        if ($role === 'super-admin') {
            return;
        }

        $categories = self::CATEGORIES[$role] ?? [];
        if (!$categories) {
            $query->whereRaw('1 = 0');
            return;
        }

        $query->whereIn('data->category', $categories);

        // Fail closed for older untagged notices: their original intended
        // role cannot be proven. Keep records intact, but do not expose them.
        $query->where('data->audience_role', $role);

        if ($role === 'doctor') {
            // Pharmacists receive prescription notices. Doctors are only
            // entitled to their own dispensing/payment follow-up notices.
            $query->where(function ($q) {
                $q->where('data->category', '!=', 'pharmacy')
                    ->orWhere(function ($pharmacy) {
                        $pharmacy->where('data->category', 'pharmacy')
                            ->where(function ($event) {
                                $event->where('data->event_key', 'like', 'dispense:%')
                                    ->orWhere('data->event_key', 'like', 'pharmacy-payment:%')
                                    ->orWhere('data->event_key', 'like', 'pharmacy-refund:%');
                            });
                    });
            });
            // Doctor account notices are sent to the doctor's own user; do
            // not expose generic staff administration events to doctors.
            $query->where(function ($q) {
                $q->where('data->category', '!=', 'staff')
                    ->orWhereIn('data->title', [
                        'Doctor added', 'Doctor profile updated', 'Doctor removed',
                    ]);
            });
        }
    }
}
