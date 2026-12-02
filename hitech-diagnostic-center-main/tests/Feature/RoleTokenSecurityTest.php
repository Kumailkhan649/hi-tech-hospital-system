<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleTokenSecurityTest extends TestCase
{
    use RefreshDatabase;

    private function createRole(string $name, string $slug): Role
    {
        return Role::create([
            'name' => $name,
            'slug' => $slug,
        ]);
    }

    private function createStaff(Role $role, string $email): User
    {
        return User::create([
            'name' => 'Security Test Staff',
            'email' => $email,
            'password' => 'TestPassword123!',
            'role_id' => $role->id,
            'status' => 'active',
        ]);
    }

    private function registrationData(
        Role $role,
        string $email
    ): array {
        return [
            'name' => 'New Security Test Staff',
            'email' => $email,
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
            'role_id' => $role->id,
        ];
    }

    public function test_admin_cannot_create_another_admin(): void
    {
        $adminRole = $this->createRole('Admin', 'admin');

        $admin = $this->createStaff(
            $adminRole,
            'existing-admin@example.invalid'
        );

        $token = $admin->createToken('security-test')->plainTextToken;

        $email = 'new-admin@example.invalid';

        $this->withToken($token)
            ->postJson(
                '/api/auth/register',
                $this->registrationData($adminRole, $email)
            )
            ->assertForbidden();

        $this->assertDatabaseMissing('users', [
            'email' => $email,
        ]);
    }

    public function test_admin_cannot_create_super_admin(): void
    {
        $adminRole = $this->createRole('Admin', 'admin');
        $superAdminRole = $this->createRole(
            'Super Admin',
            'super-admin'
        );

        $admin = $this->createStaff(
            $adminRole,
            'normal-admin@example.invalid'
        );

        $token = $admin->createToken('security-test')->plainTextToken;

        $email = 'blocked-super-admin@example.invalid';

        $this->withToken($token)
            ->postJson(
                '/api/auth/register',
                $this->registrationData($superAdminRole, $email)
            )
            ->assertForbidden();

        $this->assertDatabaseMissing('users', [
            'email' => $email,
        ]);
    }

    public function test_super_admin_can_create_admin(): void
    {
        $superAdminRole = $this->createRole(
            'Super Admin',
            'super-admin'
        );

        $adminRole = $this->createRole('Admin', 'admin');

        $superAdmin = $this->createStaff(
            $superAdminRole,
            'super-admin@example.invalid'
        );

        $token = $superAdmin
            ->createToken('security-test')
            ->plainTextToken;

        $email = 'permitted-admin@example.invalid';

        $this->withToken($token)
            ->postJson(
                '/api/auth/register',
                $this->registrationData($adminRole, $email)
            )
            ->assertCreated()
            ->assertJsonPath('user.role.slug', 'admin');

        $this->assertDatabaseHas('users', [
            'email' => $email,
            'role_id' => $adminRole->id,
            'status' => 'active',
        ]);
    }

    public function test_logout_revokes_current_bearer_token(): void
    {
        $adminRole = $this->createRole('Admin', 'admin');

        $admin = $this->createStaff(
            $adminRole,
            'logout-test@example.invalid'
        );

        $accessToken = $admin->createToken('security-test');

        $plainToken = $accessToken->plainTextToken;
        $tokenId = $accessToken->accessToken->id;

        $this->withToken($plainToken)
            ->getJson('/api/auth/me')
            ->assertOk();

        $this->withToken($plainToken)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $tokenId,
        ]);

app('auth')->forgetGuards();

        $this->withToken($plainToken)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
    }

    public function test_expired_sanctum_token_is_rejected(): void
    {
        config()->set('sanctum.expiration', 60);

        $adminRole = $this->createRole('Admin', 'admin');

        $admin = $this->createStaff(
            $adminRole,
            'expired-token@example.invalid'
        );

        $accessToken = $admin->createToken('security-test');

        $accessToken->accessToken
            ->forceFill([
                'created_at' => now()->subMinutes(61),
            ])
            ->save();

        $this->withToken($accessToken->plainTextToken)
            ->getJson('/api/auth/me')
            ->assertUnauthorized();
    }
}