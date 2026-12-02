<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Patient;
use App\Models\Invoice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InvoiceApiTest extends TestCase
{
    use RefreshDatabase;

private function createCashierUser()
    {
        $role = Role::create([
            'name'=>'Cashier',
            'slug'=>'cashier'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createPatient(User $user)
    {
        return Patient::create([

            'full_name'=>'Invoice Patient',

            'phone'=>'03004444444',

            'gender'=>'male',

            'registered_by'=>$user->id

        ]);
    }

public function test_cashier_can_create_invoice()
    {
        $cashier = $this->createCashierUser();

        $patient = $this->createPatient($cashier);

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson('/api/invoices',[

            'patient_id'=>$patient->id,

            'items'=>[

                [

                    'item_type'=>'consultation',

                    'description'=>'Doctor Consultation Fee',

                    'amount'=>5000

                ]

            ]

        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('invoices',[

            'patient_id'=>$patient->id,

            'created_by'=>$cashier->id

        ]);
    }

public function test_cashier_can_view_invoices()
    {
        $cashier = $this->createCashierUser();

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->getJson('/api/invoices');

$response->assertStatus(200);
    }

public function test_cashier_cannot_update_invoice_discount()
    {
        $cashier = $this->createCashierUser();
        $patient = $this->createPatient($cashier);

        $invoice = Invoice::create([
            'patient_id' => $patient->id,
            'invoice_number' => 'INV-CASHIER-DENIED',
            'total_amount' => 5000,
            'discount_amount' => 0,
            'status' => 'unpaid',
            'created_by' => $cashier->id,
        ]);

        $this->actingAs($cashier, 'sanctum')
            ->putJson('/api/invoices/'.$invoice->id, [
                'discount_amount' => 500,
            ])
            ->assertForbidden();

        $this->assertDatabaseHas('invoices', [
            'id' => $invoice->id,
            'discount_amount' => 0,
        ]);
    }

    public function test_manager_can_update_invoice_discount()
    {
        $managerRole = Role::create([
            'name' => 'Manager',
            'slug' => 'manager',
        ]);

        $manager = User::factory()->create([
            'role_id' => $managerRole->id,
            'status' => 'active',
        ]);

        $patient = $this->createPatient($manager);

        $createResponse = $this->actingAs($manager, 'sanctum')
            ->postJson('/api/invoices', [
                'patient_id' => $patient->id,
                'items' => [[
                    'item_type' => 'consultation',
                    'description' => 'Consultation fee',
                    'amount' => 5000,
                ]],
            ])
            ->assertCreated();

        $invoiceId = $createResponse->json('invoice.id');
        $this->assertNotNull($invoiceId);

        $this->actingAs($manager, 'sanctum')
            ->putJson('/api/invoices/'.$invoiceId, [
                'discount_amount' => 500,
            ])
            ->assertOk();

        $this->assertDatabaseHas('invoices', [
            'id' => $invoiceId,
            'discount_amount' => 500,
        ]);
    }

}