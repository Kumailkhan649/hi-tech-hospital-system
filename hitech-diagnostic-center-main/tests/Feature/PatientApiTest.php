<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Role;
use App\Models\Patient;
use App\Models\Invoice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PatientApiTest extends TestCase
{
    use RefreshDatabase;

private function createCashierUser()
    {
        $role = Role::create([
            'name' => 'Cashier',
            'slug' => 'cashier'
        ]);

return User::factory()->create([
            'role_id' => $role->id,
            'status' => 'active'
        ]);
    }

private function createManagerUser()
    {
        $role = Role::create([
            'name' => 'Manager',
            'slug' => 'manager'
        ]);

return User::factory()->create([
            'role_id' => $role->id,
            'status' => 'active'
        ]);
    }

private function createInvoice(User $user)
    {
        $patient = Patient::create([

            'full_name' => 'Payment Patient',

            'phone' => '03005555555',

            'gender' => 'male',

            'registered_by' => $user->id

        ]);

return Invoice::create([

            'patient_id' => $patient->id,

            'total_amount' => 5000,

            'discount_amount' => 0,

            'paid_amount' => 0,

            'status' => 'unpaid',

            'created_by' => $user->id

        ]);
    }

public function test_cashier_can_add_payment()
    {
        $cashier = $this->createCashierUser();

        $invoice = $this->createInvoice($cashier);

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(
            '/api/invoices/'.$invoice->id.'/payments',
            [
                'amount' => 2000,
                'payment_method' => 'cash'
            ]
        );

$response->assertStatus(201);

$this->assertDatabaseHas('payments',[
            'invoice_id' => $invoice->id,
            'amount' => 2000
        ]);
    }

public function test_invoice_becomes_partial_after_payment()
    {
        $cashier = $this->createCashierUser();

        $invoice = $this->createInvoice($cashier);

$this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(
            '/api/invoices/'.$invoice->id.'/payments',
            [
                'amount' => 2000,
                'payment_method' => 'cash'
            ]
        );

$invoice->refresh();

$this->assertEquals(
            'partial',
            $invoice->status
        );
    }

public function test_invoice_becomes_paid_after_full_payment()
    {
        $cashier = $this->createCashierUser();

        $invoice = $this->createInvoice($cashier);

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(
            '/api/invoices/'.$invoice->id.'/payments',
            [
                'amount' => 5000,
                'payment_method' => 'cash'
            ]
        );

$response->assertStatus(201);

$invoice->refresh();

$this->assertEquals(
            'paid',
            $invoice->status
        );
    }

public function test_manager_can_refund_payment()
    {
        $cashier = $this->createCashierUser();

        $manager = $this->createManagerUser();

$invoice = $this->createInvoice($cashier);

$paymentResponse = $this->actingAs(
            $cashier,
            'sanctum'
        )->postJson(
            '/api/invoices/'.$invoice->id.'/payments',
            [
                'amount' => 2000,
                'payment_method' => 'cash'
            ]
        );

$paymentId = $paymentResponse->json('payment.id');

$response = $this->actingAs(
            $manager,
            'sanctum'
        )->postJson(
            '/api/payments/'.$paymentId.'/refund',
            [
                'refund_reason' => 'Customer request'
            ]
        );

$response->assertStatus(200);

$this->assertDatabaseHas('payments',[

            'id' => $paymentId,

            'is_refunded' => 1

        ]);
    }

public function test_cashier_can_view_daily_report()
    {
        $cashier = $this->createCashierUser();

$response = $this->actingAs(
            $cashier,
            'sanctum'
        )->getJson(
            '/api/payments/daily-report'
        );

$response->assertStatus(200);
    }
}