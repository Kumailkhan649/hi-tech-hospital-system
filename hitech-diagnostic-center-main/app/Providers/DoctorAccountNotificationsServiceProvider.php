<?php

namespace App\Providers;

use App\Models\Doctor;
use App\Models\User;
use App\Notifications\HospitalActivityNotification;
use Illuminate\Support\ServiceProvider;
use Throwable;

class DoctorAccountNotificationsServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Doctor::created(fn (Doctor $doctor) => $this->sendNotice($doctor, 'added'));
        Doctor::updated(fn (Doctor $doctor) => $this->sendNotice($doctor, 'updated'));
        Doctor::deleting(fn (Doctor $doctor) => $this->sendNotice($doctor, 'removed'));
    }

    private function sendNotice(Doctor $doctor, string $action): void
    {
        try {
            $titles = [
                'added' => 'Doctor added',
                'updated' => 'Doctor profile updated',
                'removed' => 'Doctor removed',
            ];

            $messages = [
                'added' => 'Your doctor account has been created.',
                'updated' => 'Your doctor profile has been updated.',
                'removed' => 'Your doctor assignment has been removed.',
            ];

            $title = $titles[$action];
            $doctorUser = $doctor->user()->first();

            if ($doctorUser && $doctorUser->status === 'active' && $doctorUser->role?->slug === 'doctor') {
                $doctorUser->notify(new HospitalActivityNotification(
                    $title,
                    $messages[$action],
                    'staff',
                    '/dashboard'
                ));
            }

            $superAdmins = User::query()
                ->whereHas('role', fn ($query) =>
                    $query->where('slug', 'super-admin')
                )
                ->where('status', 'active')
                ->get();

            foreach ($superAdmins as $admin) {
                if ($doctorUser && $admin->id === $doctorUser->id) {
                    continue;
                }

                $admin->notify(new HospitalActivityNotification(
                    $title,
                    'Doctor record #' . $doctor->id . ' was ' . $action . '.',
                    'staff',
                    '/doctors'
                ));
            }
        } catch (Throwable $error) {
            report($error);
        }
    }
}