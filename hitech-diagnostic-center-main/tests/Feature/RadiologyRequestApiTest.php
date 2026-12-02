<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\RadiologyRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RadiologyRequestApiTest extends TestCase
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
            'full_name'=>'Radiology Patient',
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
            'diagnosis'=>'Chest pain'
        ]);

return [
            'doctor'=>$doctorData,
            'consultation'=>$consultation
        ];
    }

public function test_doctor_can_create_radiology_request()
    {
        $data = $this->createConsultation();

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->postJson('/api/radiology-requests',[
            'consultation_id'=>$data['consultation']->id,
            'scan_type'=>'ct_scan'
        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('radiology_requests',[
            'scan_type'=>'ct_scan',
            'status'=>'pending'
        ]);
    }

public function test_doctor_can_view_radiology_requests()
    {
        $data = $this->createConsultation();

RadiologyRequest::create([
            'consultation_id'=>$data['consultation']->id,
            'patient_id'=>$data['consultation']->patient_id,
            'doctor_id'=>$data['consultation']->doctor_id,
            'scan_type'=>'mri',
            'status'=>'pending'
        ]);

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->getJson('/api/radiology-requests');

$response->assertStatus(200);
    }

public function test_doctor_cannot_complete_radiology_request()
    {
        $data = $this->createConsultation();

        $radiology = RadiologyRequest::create([
            'consultation_id' => $data['consultation']->id,
            'patient_id' => $data['consultation']->patient_id,
            'doctor_id' => $data['consultation']->doctor_id,
            'scan_type' => 'xray',
            'status' => 'pending',
        ]);

        $this->actingAs($data['doctor']['user'], 'sanctum')
            ->putJson('/api/radiology-requests/'.$radiology->id, [
                'status' => 'completed',
                'report' => 'Normal chest X-ray',
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('radiology_requests', [
            'id' => $radiology->id,
            'status' => 'pending',
        ]);
    }

    public function test_admin_can_complete_radiology_request_with_report()
    {
        $data = $this->createConsultation();

        $radiology = RadiologyRequest::create([
            'consultation_id' => $data['consultation']->id,
            'patient_id' => $data['consultation']->patient_id,
            'doctor_id' => $data['consultation']->doctor_id,
            'scan_type' => 'xray',
            'status' => 'pending',
        ]);

        $adminRole = Role::create([
            'name' => 'Admin',
            'slug' => 'admin',
        ]);

        $admin = User::factory()->create([
            'role_id' => $adminRole->id,
            'status' => 'active',
        ]);

        $this->actingAs($admin, 'sanctum')
            ->putJson('/api/radiology-requests/'.$radiology->id, [
                'status' => 'completed',
                'report' => 'Normal chest X-ray',
            ])
            ->assertOk();

        $this->assertDatabaseHas('radiology_requests', [
            'id' => $radiology->id,
            'status' => 'completed',
            'report' => 'Normal chest X-ray',
        ]);
    }
}