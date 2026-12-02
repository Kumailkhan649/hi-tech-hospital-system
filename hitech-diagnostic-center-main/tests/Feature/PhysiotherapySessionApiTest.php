<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\PhysiotherapyPlan;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PhysiotherapySessionApiTest extends TestCase
{
    use RefreshDatabase;

private function createPhysiotherapistUser()
    {
        $role = Role::create([
            'name'=>'Physiotherapist',
            'slug'=>'physiotherapist'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createDoctor()
    {
        $role = Role::create([
            'name'=>'Doctor',
            'slug'=>'doctor'
        ]);

$user = User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);

return Doctor::create([
            'user_id'=>$user->id
        ]);
    }

private function createPlan(User $therapist)
    {
        $doctor = $this->createDoctor();

$patient = Patient::create([

            'full_name'=>'Physio Session Patient',

            'phone'=>'03003333333',

            'gender'=>'male',

            'registered_by'=>$therapist->id

        ]);

return PhysiotherapyPlan::create([

            'patient_id'=>$patient->id,

            'doctor_id'=>$doctor->id,

            'therapist_id'=>$therapist->id,

            'condition'=>'Back Pain',

            'goals'=>'Recovery',

            'total_sessions_planned'=>5,

            'status'=>'active'

        ]);
    }

public function test_therapist_can_create_session()
    {
        $therapist = $this->createPhysiotherapistUser();

$plan = $this->createPlan($therapist);

$response = $this->actingAs(
            $therapist,
            'sanctum'
        )->postJson(
            '/api/physiotherapy-plans/'.$plan->id.'/sessions',
            [

                'session_date'=>'2026-10-01 10:00:00'

            ]
        );

$response->assertStatus(201);

$this->assertDatabaseHas('physiotherapy_sessions',[

            'physiotherapy_plan_id'=>$plan->id,

            'status'=>'scheduled'

        ]);
    }

public function test_therapist_can_complete_session()
    {
        $therapist = $this->createPhysiotherapistUser();

$plan = $this->createPlan($therapist);

$session = $plan->sessions()->create([

            'session_date'=>'2026-10-01 10:00:00',

            'status'=>'scheduled'

        ]);

$response = $this->actingAs(
            $therapist,
            'sanctum'
        )->putJson(
            '/api/physiotherapy-sessions/'.$session->id,
            [

                'status'=>'completed',

                'therapist_notes'=>'Good improvement',

                'progress_notes'=>'Pain reduced'

            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas('physiotherapy_sessions',[

            'id'=>$session->id,

            'status'=>'completed'

        ]);
    }

public function test_therapist_can_view_session()
    {
        $therapist = $this->createPhysiotherapistUser();

$plan = $this->createPlan($therapist);

$session = $plan->sessions()->create([

            'session_date'=>'2026-10-01 10:00:00',

            'status'=>'scheduled'

        ]);

$response = $this->actingAs(
            $therapist,
            'sanctum'
        )->getJson(
            '/api/physiotherapy-sessions/'.$session->id
        );

$response->assertStatus(200);
    }

public function test_therapist_can_update_session()
    {
        $therapist = $this->createPhysiotherapistUser();

$plan = $this->createPlan($therapist);

$session = $plan->sessions()->create([

            'session_date'=>'2026-10-01 10:00:00',

            'status'=>'scheduled'

        ]);

$response = $this->actingAs(
            $therapist,
            'sanctum'
        )->putJson(
            '/api/physiotherapy-sessions/'.$session->id,
            [

                'status'=>'completed',

                'therapist_notes'=>'Completed session',

                'progress_notes'=>'Patient improved'

            ]
        );

$response->assertStatus(200);
    }
}