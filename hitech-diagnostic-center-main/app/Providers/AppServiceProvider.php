<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{

public function register(): void
    {

    }

public function boot(): void
    {
        RateLimiter::for('staff-login', function (Request $request) {
            $email = strtolower(trim((string) $request->input('email', '')));
            $ip = (string) $request->ip();

            return [
                Limit::perMinute(5)->by(
                    'staff-email-ip:'.hash('sha256', $email.'|'.$ip)
                ),
                Limit::perMinute(60)->by('staff-ip:'.$ip),
            ];
        });
    }
}
