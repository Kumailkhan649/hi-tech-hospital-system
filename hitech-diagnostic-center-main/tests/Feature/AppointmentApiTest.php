<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Patient;
use App\Models\Doctor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AppointmentApiTest extends TestCase
{
    use RefreshDatabase;

private function createRole($name, $slug)
    {
        return Role::create([
            'name'=>$name,
            'slug'=>$slug,
        ]);
    }

private function createReceptionistUser()
    {
        $role = $this->createRole(
            'Receptionist',
            'receptionist'
        );

        return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createDoctorUser($schedule = true)
    {
        $role = $this->createRole(
            'Doctor',
            'doctor'
        );

        $user = User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);

        $doctor = Doctor::create([
            'user_id'=>$user->id,
        ]);

if ($schedule) {

            $doctor->schedules()->create([
                'day'=>'friday',
                'start_time'=>'09:00',
                'end_time'=>'13:00',
                'break_start_time'=>'11:00',
                'break_end_time'=>'11:30',
                'is_active'=>true
            ]);

        }

return [
            'user'=>$user,
            'doctor'=>$doctor
        ];
    }

private function createPatient($user, $name = 'Test Patient')
    {
        return Patient::create([
            'full_name'=>$name,
            'phone'=>'03005555555',
            'gender'=>'male',
            'registered_by'=>$user->id
        ]);
    }

public function test_receptionist_can_create_appointment()
    {
        $receptionist = $this->createReceptionistUser();

        $doctorData = $this->createDoctorUser();

        $patient = $this->createPatient(
            $receptionist,
            'Appointment Patient'
        );

$response = $this->actingAs(
            $receptionist,
            'sanctum'
        )->postJson('/api/appointments',[
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>now()->next('Friday')->toDateString(),
            'appointment_time'=>'10:00'
        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('appointments',[
            'patient_id'=>$patient->id,
            'status'=>'waiting'
        ]);
    }

public function test_duplicate_appointment_is_blocked()
    {
        $receptionist = $this->createReceptionistUser();

        $doctorData = $this->createDoctorUser();

        $patient = $this->createPatient(
            $receptionist,
            'Duplicate Patient'
        );

$data = [
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>now()->next('Friday')->toDateString(),
            'appointment_time'=>'10:00'
        ];

$this->actingAs($receptionist,'sanctum')
            ->postJson('/api/appointments',$data);

$response = $this->actingAs($receptionist,'sanctum')
            ->postJson('/api/appointments',$data);

$response->assertStatus(422)
            ->assertJsonPath('message', 'Doctor already has another appointment around this time');
    }

public function test_doctor_unavailable_day_is_blocked()
    {
        $receptionist = $this->createReceptionistUser();

        $doctorData = $this->createDoctorUser();

        $patient = $this->createPatient(
            $receptionist,
            'Unavailable Day Patient'
        );

$response = $this->actingAs(
            $receptionist,
            'sanctum'
        )->postJson('/api/appointments',[
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>now()->next('Saturday')->toDateString(),
            'appointment_time'=>'10:00'
        ]);

$response->assertStatus(422)
            ->assertJsonPath('message', 'Doctor is not available on this day');
    }

public function test_appointment_outside_working_hours_is_blocked()
    {
        $receptionist = $this->createReceptionistUser();

        $doctorData = $this->createDoctorUser();

        $patient = $this->createPatient(
            $receptionist,
            'Outside Hours Patient'
        );

$response = $this->actingAs(
            $receptionist,
            'sanctum'
        )->postJson('/api/appointments',[
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>now()->next('Friday')->toDateString(),
            'appointment_time'=>'15:00'
        ]);

$response->assertStatus(422)
            ->assertJsonPath('message', 'Appointment time is outside doctor working hours');
    }

public function test_break_time_appointment_is_blocked()
    {
        $receptionist = $this->createReceptionistUser();

        $doctorData = $this->createDoctorUser();

        $patient = $this->createPatient(
            $receptionist,
            'Break Time Patient'
        );

$response = $this->actingAs(
            $receptionist,
            'sanctum'
        )->postJson('/api/appointments',[
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>now()->next('Friday')->toDateString(),
            'appointment_time'=>'11:15'
        ]);

$response->assertStatus(422)
            ->assertJsonPath('message', 'Doctor is unavailable during break time');
    }
}