<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Patient;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BillingApiTest extends TestCase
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

private function createManagerUser()
    {
        $role = Role::create([
            'name'=>'Manager',
            'slug'=>'manager'
        ]);

return User::factory()->create([
            'role_id'=>$role->id,
            'status'=>'active'
        ]);
    }

private function createPatient(User $user)
    {
        return Patient::create([

            'full_name'=>'Billing Test Patient',

            'phone'=>'03009999999',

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

                    'description'=>'Doctor Consultation',

                    'amount'=>1000
                ]

            ]

        ]);

$response->assertStatus(201);

$this->assertDatabaseHas('invoices',[

            'patient_id'=>$patient->id,

            'total_amount'=>1000

        ]);

    }

public function test_cashier_can_receive_payment()
    {

        $cashier = $this->createCashierUser();

$patient = $this->createPatient($cashier);

$invoiceResponse = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson('/api/invoices',[

            'patient_id'=>$patient->id,

'items'=>[

                [
                    'item_type'=>'consultation',

                    'description'=>'Consultation Fee',

                    'amount'=>500
                ]

            ]

        ]);

$invoiceResponse->assertStatus(201);

$invoiceId = $invoiceResponse->json('invoice.id');

$this->assertNotNull($invoiceId);

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(

            "/api/invoices/{$invoiceId}/payments",

            [

                'amount'=>500,

                'payment_method'=>'cash'

            ]

        );

$response->assertStatus(201);

$this->assertDatabaseHas('payments',[

            'invoice_id'=>$invoiceId,

            'amount'=>500

        ]);

    }

public function test_manager_can_refund_payment()
    {

        $cashier = $this->createCashierUser();

$manager = $this->createManagerUser();

$patient = $this->createPatient($cashier);

$invoiceResponse = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson('/api/invoices',[

            'patient_id'=>$patient->id,

'items'=>[

                [
                    'item_type'=>'consultation',

                    'description'=>'Consultation Fee',

                    'amount'=>500
                ]

            ]

        ]);

$invoiceId = $invoiceResponse->json('invoice.id');

$paymentResponse = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(

            "/api/invoices/{$invoiceId}/payments",

            [

                'amount'=>500,

                'payment_method'=>'cash'

            ]

        );

$paymentId = $paymentResponse->json('payment.id');

$response = $this->actingAs(
            $manager,
            'sanctum'
        )->postJson(

            "/api/payments/{$paymentId}/refund",

            [

                'refund_reason'=>'Patient requested refund'

            ]

        );

$response->assertStatus(200);

$this->assertDatabaseHas('payments',[

            'id'=>$paymentId,

            'is_refunded'=>true

        ]);

    }

public function test_cashier_can_view_daily_payment_report()
    {

        $cashier = $this->createCashierUser();

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->getJson('/api/payments/daily-report');

$response->assertStatus(200);

$response->assertJsonStructure([

            'date',

            'total_collected',

            'totals_by_method',

            'transaction_count'

        ]);

    }

}