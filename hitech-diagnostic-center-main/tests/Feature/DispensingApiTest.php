<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Medicine;
use App\Models\Patient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DispensingApiTest extends TestCase
{
    use RefreshDatabase;

private function createPharmacistUser()
    {
        $role = Role::create([
            'name'=>'Pharmacist',
            'slug'=>'pharmacist'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createPatient(User $user)
    {
        return Patient::create([

            'full_name'=>'Dispensing Patient',
            'phone'=>'03001111111',
            'gender'=>'male',
            'registered_by'=>$user->id

        ]);
    }

private function createMedicine()
    {
        return Medicine::create([

            'name'=>'Paracetamol',
            'category'=>'Tablet',
            'unit'=>'Box',
            'quantity'=>100,
            'purchase_price'=>50,
            'sale_price'=>70

        ]);
    }

public function test_pharmacist_can_dispense_medicine()
    {
        $pharmacist = $this->createPharmacistUser();

        $patient = $this->createPatient($pharmacist);

        $medicine = $this->createMedicine();

$response = $this->actingAs(
            $pharmacist,
            'sanctum'
        )->postJson('/api/dispensing',[

            'medicine_id'=>$medicine->id,

            'patient_id'=>$patient->id,

            'quantity_dispensed'=>5

        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('dispensed_medicines',[

            'medicine_id'=>$medicine->id,

            'patient_id'=>$patient->id,

            'quantity_dispensed'=>5

        ]);

    }

public function test_stock_decreases_after_dispensing()
    {
        $pharmacist = $this->createPharmacistUser();

        $patient = $this->createPatient($pharmacist);

        $medicine = $this->createMedicine();

$this->actingAs(
            $pharmacist,
            'sanctum'
        )->postJson('/api/dispensing',[

            'medicine_id'=>$medicine->id,

            'patient_id'=>$patient->id,

            'quantity_dispensed'=>10

        ]);

$this->assertDatabaseHas('medicines',[

            'id'=>$medicine->id,

            'quantity'=>90

        ]);

    }

public function test_cannot_dispense_if_stock_insufficient()
    {
        $pharmacist = $this->createPharmacistUser();

        $patient = $this->createPatient($pharmacist);

$medicine = Medicine::create([

            'name'=>'Low Stock Medicine',

            'category'=>'Tablet',

            'unit'=>'Box',

            'quantity'=>2,

            'purchase_price'=>10,

            'sale_price'=>20

        ]);

$response = $this->actingAs(
            $pharmacist,
            'sanctum'
        )->postJson('/api/dispensing',[

            'medicine_id'=>$medicine->id,

            'patient_id'=>$patient->id,

            'quantity_dispensed'=>5

        ]);

$response->assertStatus(422);

    }

public function test_pharmacist_can_view_dispensing_history()
    {
        $pharmacist = $this->createPharmacistUser();

$response = $this->actingAs(
            $pharmacist,
            'sanctum'
        )->getJson('/api/dispensing');

$response->assertStatus(200);

    }

}