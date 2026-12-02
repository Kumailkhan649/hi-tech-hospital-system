<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\HospitalSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HospitalSettingApiTest extends TestCase
{
    use RefreshDatabase;

private function createAdminUser()
    {
        $role = Role::create([
            'name' => 'Admin',
            'slug' => 'admin'
        ]);

return User::factory()->create([
            'role_id' => $role->id,
            'status' => 'active'
        ]);
    }

public function test_admin_can_view_hospital_settings()
    {
        $admin = $this->createAdminUser();

HospitalSetting::create([

            'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE',

            'address' => 'Hospital road Tangi',

            'phone' => '03000000000',

            'currency' => 'PKR'

        ]);

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson(
            '/api/hospital-settings'
        );

$response->assertStatus(200);
    }

public function test_admin_can_create_hospital_settings()
    {
        $admin = $this->createAdminUser();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->putJson(
            '/api/hospital-settings',
            [

                'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE',

                'address' => 'Hospital road Tangi opposite grid station',

                'phone' => '03001234567',

                'email' => 'info@hitech.com',

                'currency' => 'PKR',

                'timezone' => 'Asia/Karachi',

                'receipt_footer_text' => 'Thank you for visiting'

            ]
        );

$response->assertStatus(201);

$this->assertDatabaseHas(
            'hospital_settings',
            [
                'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE'
            ]
        );
    }

public function test_admin_can_update_hospital_settings()
    {
        $admin = $this->createAdminUser();

HospitalSetting::create([

            'hospital_name' => 'Old Hospital',

            'currency' => 'PKR'

        ]);

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->putJson(
            '/api/hospital-settings',
            [

                'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE',

                'currency' => 'PKR'

            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas(
            'hospital_settings',
            [

                'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE'

            ]
        );
    }

}