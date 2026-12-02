<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserApiTest extends TestCase
{
    use RefreshDatabase;

private function createAdmin()
    {
        $role = Role::create([
            'name'=>'Admin',
            'slug'=>'admin'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createRole()
    {
        return Role::create([
            'name'=>'Receptionist',
            'slug'=>'receptionist'
        ]);
    }

public function test_admin_can_view_users()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/users');

$response->assertStatus(200);
    }

public function test_admin_can_create_user()
    {
        $admin = $this->createAdmin();

        $role = $this->createRole();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->postJson('/api/users',[

            'name'=>'Reception User',
            'email'=>'reception@test.com',
            'password'=>'password123',
            'role_id'=>$role->id

        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('users',[

            'email'=>'reception@test.com',
            'status'=>'active'

        ]);
    }

public function test_admin_can_update_user()
    {
        $admin = $this->createAdmin();

        $role = $this->createRole();

$user = User::factory()->create([

            'role_id'=>$role->id,
            'status'=>'active'

        ]);

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->putJson(
            '/api/users/'.$user->id,
            [

                'name'=>'Updated User',
                'status'=>'suspended'

            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas('users',[

            'name'=>'Updated User',
            'status'=>'suspended'

        ]);
    }

public function test_admin_can_delete_user()
    {
        $admin = $this->createAdmin();

        $role = $this->createRole();

$user = User::factory()->create([

            'role_id'=>$role->id,
            'status'=>'active'

        ]);

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->deleteJson(
            '/api/users/'.$user->id
        );

$response->assertStatus(200);

$this->assertSoftDeleted('users',[

            'id'=>$user->id

        ]);
    }
}