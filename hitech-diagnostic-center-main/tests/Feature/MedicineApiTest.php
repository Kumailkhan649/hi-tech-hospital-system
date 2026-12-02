<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Medicine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MedicineApiTest extends TestCase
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

public function test_pharmacist_can_create_medicine()
    {
        $user = $this->createPharmacistUser();

$response = $this->actingAs(
            $user,
            'sanctum'
        )->postJson('/api/medicines',[

            'name'=>'Paracetamol',
            'category'=>'Tablet',
            'unit'=>'Box',
            'quantity'=>100,
            'purchase_price'=>50,
            'sale_price'=>70,
            'expiry_date'=>'2027-01-01',
            'batch_number'=>'PCM001'

        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('medicines',[

            'name'=>'Paracetamol',
            'quantity'=>100

        ]);
    }

public function test_pharmacist_can_view_medicines()
    {
        $user = $this->createPharmacistUser();

Medicine::create([

            'name'=>'Test Medicine',
            'quantity'=>50,
            'purchase_price'=>20,
            'sale_price'=>30

        ]);

$response = $this->actingAs(
            $user,
            'sanctum'
        )->getJson('/api/medicines');

$response->assertStatus(200);
    }

public function test_pharmacist_can_update_medicine()
    {
        $user = $this->createPharmacistUser();

$medicine = Medicine::create([

            'name'=>'Old Medicine',
            'quantity'=>20,
            'purchase_price'=>10,
            'sale_price'=>15

        ]);

$response = $this->actingAs(
            $user,
            'sanctum'
        )->putJson(
            '/api/medicines/'.$medicine->id,
            [

                'name'=>'Updated Medicine',
                'quantity'=>50,
                'purchase_price'=>10,
                'sale_price'=>20

            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas('medicines',[

            'name'=>'Updated Medicine',
            'quantity'=>50

        ]);
    }

public function test_pharmacist_can_delete_medicine()
    {
        $user = $this->createPharmacistUser();

$medicine = Medicine::create([

            'name'=>'Delete Medicine',
            'quantity'=>10,
            'purchase_price'=>5,
            'sale_price'=>8

        ]);

$response = $this->actingAs(
            $user,
            'sanctum'
        )->deleteJson(
            '/api/medicines/'.$medicine->id
        );

$response->assertStatus(200);

$this->assertDatabaseMissing('medicines',[

            'id'=>$medicine->id

        ]);
    }

public function test_low_stock_filter()
    {
        $user = $this->createPharmacistUser();

Medicine::create([

            'name'=>'Low Stock Medicine',
            'quantity'=>5,
            'purchase_price'=>10,
            'sale_price'=>20

        ]);

$response = $this->actingAs(
            $user,
            'sanctum'
        )->getJson('/api/medicines?low_stock=true');

$response->assertStatus(200);
    }
}