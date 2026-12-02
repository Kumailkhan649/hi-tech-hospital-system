<?php

namespace Tests\Feature;

use App\Models\Appointment;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrivatePatientManagementTest extends TestCase
{
    use RefreshDatabase;

    private function staff(string $role): User
    {
        $roleRow = Role::firstOrCreate(
            ['slug' => $role],
            ['name' => ucwords(str_replace('-', ' ', $role))]
        );

        return User::factory()->create([
            'role_id' => $roleRow->id,
            'status' => 'active',
        ]);
    }

    private function visit(User $creator, string $day, string $status = 'waiting'): Appointment
    {
        $doctorUser = $this->staff('doctor');
        $doctor = Doctor::create(['user_id' => $doctorUser->id]);
        $patient = Patient::create([
            'full_name' => 'Example Test Patient',
            'phone' => '03001234567',
            'registered_by' => $creator->id,
        ]);

        return Appointment::create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'appointment_date' => $day.' 11:00:00',
            'status' => $status,
            'created_by' => $creator->id,
        ]);
    }

    public function test_admin_can_select_remove_and_reselect_one_visit(): void
    {
        $admin = $this->staff('admin');
        $visit = $this->visit($admin, '2026-11-18');

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/private-patient-management/visits?date=2026-11-18')
            ->assertOk()
            ->assertJsonPath('data.0.selected', false);

        $this->postJson('/api/private-patient-management/selections', [
            'date' => '2026-11-18',
            'appointment_ids' => [$visit->id],
        ])->assertOk()->assertJsonPath('newly_selected', 1);

        $this->getJson('/api/private-patient-management/visits?date=2026-11-18')
            ->assertOk()
            ->assertJsonPath('data.0.selected', true);

        $this->getJson('/api/private-patient-management/selected?date=2026-11-18')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->deleteJson('/api/private-patient-management/selections/'.$visit->id)
            ->assertOk();

        $this->getJson('/api/private-patient-management/selected?date=2026-11-18')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->postJson('/api/private-patient-management/selections', [
            'date' => '2026-11-18',
            'appointment_ids' => [$visit->id],
        ])->assertOk()->assertJsonPath('newly_selected', 1);

        $this->assertDatabaseCount('private_patient_assignments', 1);
        $this->assertDatabaseCount('private_patient_assignment_events', 3);
    }

    public function test_manager_cannot_manage_private_assignments(): void
    {
        $admin = $this->staff('admin');
        $manager = $this->staff('manager');
        $visit = $this->visit($admin, '2026-11-18');

        $this->actingAs($manager, 'sanctum')
            ->getJson('/api/private-patient-management/visits?date=2026-11-18')
            ->assertForbidden();

        $this->postJson('/api/private-patient-management/selections', [
            'date' => '2026-11-18',
            'appointment_ids' => [$visit->id],
        ])->assertForbidden();

        $this->deleteJson('/api/private-patient-management/selections/'.$visit->id)
            ->assertForbidden();
    }

    public function test_super_admin_can_access_private_management(): void
    {
        $super = $this->staff('super-admin');
        $this->actingAs($super, 'sanctum')
            ->getJson('/api/private-patient-management/visits?date=2026-11-18')
            ->assertOk();
    }

    public function test_cannot_select_an_appointment_from_another_date(): void
    {
        $admin = $this->staff('admin');
        $visit = $this->visit($admin, '2026-11-17');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/private-patient-management/selections', [
                'date' => '2026-11-18',
                'appointment_ids' => [$visit->id],
            ])
            ->assertUnprocessable();

        $this->assertDatabaseCount('private_patient_assignments', 0);
    }

    public function test_cancelled_appointments_cannot_be_selected(): void
    {
        $admin = $this->staff('admin');
        $visit = $this->visit($admin, '2026-11-18', 'cancelled');

        $this->actingAs($admin, 'sanctum')
            ->postJson('/api/private-patient-management/selections', [
                'date' => '2026-11-18',
                'appointment_ids' => [$visit->id],
            ])
            ->assertUnprocessable();
    }
}
