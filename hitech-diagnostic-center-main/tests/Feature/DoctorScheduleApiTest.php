<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Doctor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DoctorScheduleApiTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin()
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

    private function createDoctor()
    {
        $role = Role::create([
            'name' => 'Doctor',
            'slug' => 'doctor'
        ]);

        $user = User::factory()->create([
            'role_id' => $role->id,
            'status' => 'active'
        ]);

        return Doctor::create([
            'user_id' => $user->id,
            'qualification' => 'MBBS',
            'specialization' => 'General Physician',
            'license_number' => 'DOC-001',
            'experience_years' => 5,
            'consultation_fee' => 1000
        ]);
    }

public function test_admin_can_create_doctor_schedule()
    {
        $admin = $this->createAdmin();

        $doctor = $this->createDoctor();

        $response = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/doctors/'.$doctor->id.'/schedules', [
                'day' => 'monday',
                'start_time' => '09:00',
                'end_time' => '13:00'
            ]);

        $response->assertStatus(201);

        $this->assertDatabaseHas('doctor_schedules', [
            'doctor_id' => $doctor->id,
            'day' => 'monday'
        ]);
    }

public function test_duplicate_schedule_is_blocked()
    {
        $admin = $this->createAdmin();

        $doctor = $this->createDoctor();

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/doctors/'.$doctor->id.'/schedules', [
                'day' => 'monday',
                'start_time' => '09:00',
                'end_time' => '13:00'
            ]);

$response = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/doctors/'.$doctor->id.'/schedules', [
                'day' => 'monday',
                'start_time' => '14:00',
                'end_time' => '18:00'
            ]);

        $response->assertStatus(422);
    }

public function test_admin_can_update_schedule()
    {
        $admin = $this->createAdmin();

        $doctor = $this->createDoctor();

        $schedule = $doctor->schedules()->create([
            'day' => 'monday',
            'start_time' => '09:00',
            'end_time' => '13:00',
            'is_active' => true
        ]);

$response = $this->actingAs($admin, 'sanctum')
            ->putJson('/api/doctor-schedules/'.$schedule->id, [
                'start_time' => '10:00',
                'end_time' => '14:00'
            ]);

        $response->assertStatus(200);

        $this->assertDatabaseHas('doctor_schedules', [
            'id' => $schedule->id,
            'start_time' => '10:00'
        ]);
    }

public function test_admin_can_delete_schedule()
    {
        $admin = $this->createAdmin();

        $doctor = $this->createDoctor();

        $schedule = $doctor->schedules()->create([
            'day' => 'monday',
            'start_time' => '09:00',
            'end_time' => '13:00',
            'is_active' => true
        ]);

$response = $this->actingAs($admin, 'sanctum')
            ->deleteJson('/api/doctor-schedules/'.$schedule->id);

$response->assertStatus(200);

        $this->assertDatabaseMissing('doctor_schedules', [
            'id' => $schedule->id
        ]);
    }
}