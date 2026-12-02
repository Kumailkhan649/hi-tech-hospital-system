<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\Appointment;
use App\Models\Consultation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PrescriptionApiTest extends TestCase
{
    use RefreshDatabase;

private function createDoctorUser()
    {
        $role = Role::create([
            'name'=>'Doctor',
            'slug'=>'doctor'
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

private function createConsultation()
    {
        $doctorData = $this->createDoctorUser();

        $patient = Patient::create([
            'full_name'=>'Prescription Patient',
            'phone'=>'03008888888',
            'gender'=>'male',
            'registered_by'=>$doctorData['user']->id
        ]);

$appointment = Appointment::create([
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>'2026-09-27 10:00:00',
            'status'=>'completed',
            'created_by'=>$doctorData['user']->id
        ]);

$consultation = Consultation::create([
            'appointment_id'=>$appointment->id,
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'diagnosis'=>'Flu'
        ]);

return [
            'doctor'=>$doctorData,
            'consultation'=>$consultation
        ];
    }

public function test_doctor_can_create_prescription()
    {
        $data = $this->createConsultation();

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->postJson(
            '/api/consultations/'.$data['consultation']->id.'/prescriptions',
            [
                'medicine_name'=>'Paracetamol',
                'dosage'=>'500mg',
                'frequency'=>'Twice daily',
                'duration'=>'5 days',
                'instructions'=>'After meal'
            ]
        );

$response->assertStatus(201);

$this->assertDatabaseHas('prescriptions',[
            'medicine_name'=>'Paracetamol'
        ]);
    }

public function test_doctor_can_view_prescriptions()
    {
        $data = $this->createConsultation();

$data['consultation']->prescriptions()->create([
            'medicine_name'=>'Panadol',
            'dosage'=>'500mg'
        ]);

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->getJson(
            '/api/consultations/'.$data['consultation']->id.'/prescriptions'
        );

$response->assertStatus(200);

        $response->assertJsonFragment([
            'medicine_name'=>'Panadol'
        ]);
    }

public function test_doctor_can_update_prescription()
    {
        $data = $this->createConsultation();

$prescription = $data['consultation']->prescriptions()->create([
            'medicine_name'=>'Old Medicine'
        ]);

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->putJson(
            '/api/prescriptions/'.$prescription->id,
            [
                'medicine_name'=>'New Medicine'
            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas('prescriptions',[
            'medicine_name'=>'New Medicine'
        ]);
    }

public function test_doctor_can_delete_prescription()
    {
        $data = $this->createConsultation();

$prescription = $data['consultation']->prescriptions()->create([
            'medicine_name'=>'Delete Medicine'
        ]);

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->deleteJson(
            '/api/prescriptions/'.$prescription->id
        );

$response->assertStatus(200);

$this->assertDatabaseMissing('prescriptions',[
            'id'=>$prescription->id
        ]);
    }
}