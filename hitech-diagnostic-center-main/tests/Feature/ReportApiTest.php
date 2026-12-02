<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReportApiTest extends TestCase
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

public function test_admin_can_view_dashboard_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/dashboard');

$response->assertStatus(200);

$response->assertJsonStructure([

            'patients',

            'appointments',

            'consultations',

            'revenue'

        ]);
    }

public function test_admin_can_view_patient_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/patients');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total_patients',

            'new_this_month',

            'new_today'

        ]);
    }

public function test_admin_can_view_revenue_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/revenue');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total_revenue',

            'cash',

            'card'

        ]);
    }

public function test_admin_can_view_appointments_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/appointments');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total',

            'waiting',

            'completed',

            'cancelled'

        ]);
    }

public function test_admin_can_view_pharmacy_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/pharmacy');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total_medicines',

            'low_stock',

            'total_stock'

        ]);
    }

public function test_admin_can_view_laboratory_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/laboratory');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total',

            'pending',

            'completed'

        ]);
    }

public function test_admin_can_view_radiology_report()
    {
        $admin = $this->createAdmin();

$response = $this->actingAs(
            $admin,
            'sanctum'
        )->getJson('/api/reports/radiology');

$response->assertStatus(200);

$response->assertJsonStructure([

            'total',

            'pending',

            'completed'

        ]);
    }

}