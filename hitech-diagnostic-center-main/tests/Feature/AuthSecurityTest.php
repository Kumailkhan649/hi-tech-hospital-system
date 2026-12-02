<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_invalid_login_credentials_return_401(): void
    {
        $this->postJson('/api/auth/login', [
            'email' => 'invalid-login@example.invalid',
            'password' => 'IncorrectPassword123!',
        ])->assertUnauthorized();
    }

    public function test_profile_endpoint_requires_authentication(): void
    {
        $this->getJson('/api/auth/me')
            ->assertUnauthorized();
    }

    public function test_repeated_failed_logins_are_rate_limited(): void
    {
        $credentials = [
            'email' => 'throttle-test@example.invalid',
            'password' => 'IncorrectPassword123!',
        ];

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/auth/login', $credentials)
                ->assertUnauthorized();
        }

        $this->postJson('/api/auth/login', $credentials)
            ->assertStatus(429);
    }
}