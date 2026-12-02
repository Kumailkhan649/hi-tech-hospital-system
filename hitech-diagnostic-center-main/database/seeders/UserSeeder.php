<?php

namespace Database\Seeders;

use App\Models\Department;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {

$defaultPassword = env(
            'SEEDER_DEFAULT_PASSWORD',
            'password'
        );

$administration = Department::where(
            'name',
            'Administration'
        )->firstOrFail();

$reception = Department::where(
            'name',
            'Reception'
        )->firstOrFail();

$laboratory = Department::where(
            'name',
            'Laboratory'
        )->firstOrFail();

$radiology = Department::where(
            'name',
            'Radiology'
        )->firstOrFail();

$pharmacy = Department::where(
            'name',
            'Pharmacy'
        )->firstOrFail();

$physiotherapy = Department::where(
            'name',
            'Physiotherapy'
        )->firstOrFail();

$billing = Department::where(
            'name',
            'Billing & Accounts'
        )->firstOrFail();

$superAdminRole = Role::where(
            'slug',
            'super-admin'
        )->firstOrFail();

$adminRole = Role::where(
            'slug',
            'admin'
        )->firstOrFail();

$managerRole = Role::where(
            'slug',
            'manager'
        )->firstOrFail();

$receptionistRole = Role::where(
            'slug',
            'receptionist'
        )->firstOrFail();

$cashierRole = Role::where(
            'slug',
            'cashier'
        )->firstOrFail();

$laboratoryAssistantRole = Role::where(
            'slug',
            'laboratory_assistant'
        )->firstOrFail();

$pharmacistRole = Role::where(
            'slug',
            'pharmacist'
        )->firstOrFail();

$radiologyTechnicianRole = Role::where(
            'slug',
            'radiology_technician'
        )->firstOrFail();

$radiologistRole = Role::where(
            'slug',
            'radiologist'
        )->firstOrFail();

$physiotherapistRole = Role::where(
            'slug',
            'physiotherapist'
        )->firstOrFail();

$users = [
            [
                'email' => 'admin@hitech.com',
                'name' => 'System Admin',
                'phone' => '03000000001',
                'role_id' => $superAdminRole->id,
                'department_id' => $administration->id,
            ],

[
                'email' => 'hospital.admin@hitech.com',
                'name' => 'Hospital Administrator',
                'phone' => '03000000002',
                'role_id' => $adminRole->id,
                'department_id' => $administration->id,
            ],

[
                'email' => 'manager@hitech.com',
                'name' => 'Hospital Manager',
                'phone' => '03000000003',
                'role_id' => $managerRole->id,
                'department_id' => $administration->id,
            ],

[
                'email' => 'reception@hitech.com',
                'name' => 'Main Receptionist',
                'phone' => '03000000004',
                'role_id' => $receptionistRole->id,
                'department_id' => $reception->id,
            ],

[
                'email' => 'cashier@hitech.com',
                'name' => 'Main Cashier',
                'phone' => '03000000005',
                'role_id' => $cashierRole->id,
                'department_id' => $billing->id,
            ],

[
                'email' => 'lab@hitech.com',
                'name' => 'Laboratory Assistant',
                'phone' => '03000000006',
                'role_id' => $laboratoryAssistantRole->id,
                'department_id' => $laboratory->id,
            ],

[
                'email' => 'pharmacy@hitech.com',
                'name' => 'Main Pharmacist',
                'phone' => '03000000007',
                'role_id' => $pharmacistRole->id,
                'department_id' => $pharmacy->id,
            ],

[
                'email' => 'radiology.tech@hitech.com',
                'name' => 'Radiology Technician',
                'phone' => '03000000008',
                'role_id' => $radiologyTechnicianRole->id,
                'department_id' => $radiology->id,
            ],

[
                'email' => 'radiologist@hitech.com',
                'name' => 'Radiologist',
                'phone' => '03000000009',
                'role_id' => $radiologistRole->id,
                'department_id' => $radiology->id,
            ],

[
                'email' => 'physio@hitech.com',
                'name' => 'Physiotherapist',
                'phone' => '03000000010',
                'role_id' => $physiotherapistRole->id,
                'department_id' => $physiotherapy->id,
            ],
        ];

foreach ($users as $userData) {
            User::updateOrCreate(
                [
                    'email' => $userData['email'],
                ],
                [
                    'name' => $userData['name'],
                    'password' => Hash::make($defaultPassword),
                    'phone' => $userData['phone'],
                    'role_id' => $userData['role_id'],
                    'department_id' => $userData['department_id'],
                    'profile_picture' => null,
                    'status' => 'active',
                    'last_login_at' => null,
                ]
            );
        }
    }
}