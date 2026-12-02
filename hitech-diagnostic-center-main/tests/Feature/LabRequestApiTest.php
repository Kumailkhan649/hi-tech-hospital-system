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

class LabRequestApiTest extends TestCase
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
            'full_name'=>'Lab Patient',
            'phone'=>'03009999999',
            'gender'=>'male',
            'registered_by'=>$doctorData['user']->id
        ]);

$appointment = Appointment::create([
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'appointment_date'=>'2026-09-28 10:00:00',
            'status'=>'completed',
            'created_by'=>$doctorData['user']->id
        ]);

$consultation = Consultation::create([
            'appointment_id'=>$appointment->id,
            'patient_id'=>$patient->id,
            'doctor_id'=>$doctorData['doctor']->id,
            'diagnosis'=>'Fever'
        ]);

return [
            'doctor'=>$doctorData,
            'consultation'=>$consultation
        ];
    }

public function test_doctor_can_create_lab_request()
    {
        $data = $this->createConsultation();

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->postJson('/api/lab-requests',[
            'consultation_id'=>$data['consultation']->id,
            'test_type'=>'CBC Blood Test'
        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('lab_requests',[
            'test_type'=>'CBC Blood Test',
            'status'=>'pending'
        ]);
    }

public function test_doctor_can_view_lab_requests()
    {
        $data = $this->createConsultation();

$data['consultation']->patient;

$response = $this->actingAs(
            $data['doctor']['user'],
            'sanctum'
        )->getJson('/api/lab-requests');

$response->assertStatus(200);
    }

public function test_doctor_cannot_complete_lab_request_through_workflow()
    {
        $data = $this->createConsultation();

        $labRequest = \App\Models\LabRequest::create([
            'consultation_id' => $data['consultation']->id,
            'patient_id' => $data['consultation']->patient_id,
            'doctor_id' => $data['consultation']->doctor_id,
            'test_type' => 'CBC Blood Test',
            'status' => 'pending',
        ]);

        $this->actingAs($data['doctor']['user'], 'sanctum')
            ->putJson('/api/lab-requests/'.$labRequest->id, [
                'status' => 'completed',
                'result' => 'Normal',
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('lab_requests', [
            'id' => $labRequest->id,
            'status' => 'pending',
        ]);
    }

    public function test_lab_assistant_can_progress_request_to_processing()
    {
        $data = $this->createConsultation();

        $labRequest = \App\Models\LabRequest::create([
            'consultation_id' => $data['consultation']->id,
            'patient_id' => $data['consultation']->patient_id,
            'doctor_id' => $data['consultation']->doctor_id,
            'test_type' => 'CBC Blood Test',
            'status' => 'pending',
        ]);

        $labRole = Role::create([
            'name' => 'Laboratory Assistant',
            'slug' => 'laboratory_assistant',
        ]);

        $assistant = User::factory()->create([
            'role_id' => $labRole->id,
            'status' => 'active',
        ]);

        $this->actingAs($assistant, 'sanctum')
            ->putJson('/api/lab-requests/'.$labRequest->id, [
                'status' => 'sample_collected',
            ])
            ->assertOk();

        $this->actingAs($assistant, 'sanctum')
            ->putJson('/api/lab-requests/'.$labRequest->id, [
                'status' => 'processing',
            ])
            ->assertOk();

        $this->assertDatabaseHas('lab_requests', [
            'id' => $labRequest->id,
            'status' => 'processing',
            'technician_id' => $assistant->id,
        ]);
    }
}