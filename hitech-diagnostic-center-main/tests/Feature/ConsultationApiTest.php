<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Patient;
use App\Models\Doctor;
use App\Models\Appointment;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConsultationApiTest extends TestCase
{
    use RefreshDatabase;

private function createDoctorUser()
    {
        $role = Role::firstOrCreate([
            'slug'=>'doctor'
        ],[
            'name'=>'Doctor'
        ]);

$user = User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);

$doctor = Doctor::create([
            'user_id'=>$user->id
        ]);

return [
            'user'=>$user,
            'doctor'=>$doctor
        ];
    }

private function createReceptionistUser()
    {
        $role = Role::firstOrCreate([
            'slug'=>'receptionist'
        ],[
            'name'=>'Receptionist'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createPatient($user)
    {
        return Patient::create([
            'full_name'=>'Consultation Patient',
            'phone'=>'03007777777',
            'gender'=>'male',
            'registered_by'=>$user->id
        ]);
    }

private function createAppointment($doctor,$receptionist,$patient)
    {
        return Appointment::create([
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctor->id,
            'appointment_date'=>'2026-09-26 10:00:00',
            'status'=>'waiting',
            'created_by'=>$receptionist->id
        ]);
    }

public function test_doctor_can_create_consultation()
    {
        $doctorData = $this->createDoctorUser();

        $receptionist = $this->createReceptionistUser();

        $patient = $this->createPatient($receptionist);

$appointment = $this->createAppointment(
            $doctorData['doctor'],
            $receptionist,
            $patient
        );

$response = $this->actingAs(
            $doctorData['user'],
            'sanctum'
        )->postJson(
            '/api/appointments/'.$appointment->id.'/consultation',
            [
                'symptoms'=>'Fever',
                'diagnosis'=>'Flu',
                'treatment_plan'=>'Rest',

                'prescriptions'=>[
                    [
                        'medicine_name'=>'Paracetamol',
                        'dosage'=>'500mg',
                        'frequency'=>'Twice daily',
                        'duration'=>'5 days'
                    ]
                ]
            ]
        );

$response->assertStatus(201);

$this->assertDatabaseHas('consultations',[
            'diagnosis'=>'Flu'
        ]);

$this->assertDatabaseHas('prescriptions',[
            'medicine_name'=>'Paracetamol'
        ]);
    }

public function test_duplicate_consultation_is_blocked()
    {
        $doctorData = $this->createDoctorUser();

        $receptionist = $this->createReceptionistUser();

        $patient = $this->createPatient($receptionist);

$appointment = $this->createAppointment(
            $doctorData['doctor'],
            $receptionist,
            $patient
        );

$data = [
            'diagnosis'=>'Flu'
        ];

$this->actingAs(
            $doctorData['user'],
            'sanctum'
        )->postJson(
            '/api/appointments/'.$appointment->id.'/consultation',
            $data
        );

$response = $this->actingAs(
            $doctorData['user'],
            'sanctum'
        )->postJson(
            '/api/appointments/'.$appointment->id.'/consultation',
            $data
        );

$response->assertStatus(422);
    }

public function test_doctor_cannot_create_other_doctor_consultation()
    {
        $doctorOne = $this->createDoctorUser();

        $doctorTwo = $this->createDoctorUser();

        $receptionist = $this->createReceptionistUser();

$patient = $this->createPatient($receptionist);

$appointment = $this->createAppointment(
            $doctorTwo['doctor'],
            $receptionist,
            $patient
        );

$response = $this->actingAs(
            $doctorOne['user'],
            'sanctum'
        )->postJson(
            '/api/appointments/'.$appointment->id.'/consultation',
            [
                'diagnosis'=>'Test'
            ]
        );

$response->assertStatus(403);
    }
}