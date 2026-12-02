<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        $roles = [
            [
                'name' => 'Private Patient Viewer',
                'slug' => 'private_patient_viewer',
                'description' => 'Restricted read-only access to explicitly selected private patient visits.',
            ],
            [
                'name' => 'Super Admin',
                'slug' => 'super-admin',
                'description' => 'Full system access with complete administrative privileges.',
            ],

[
                'name' => 'Admin',
                'slug' => 'admin',
                'description' => 'Hospital administrator with broad system management access.',
            ],

[
                'name' => 'Manager',
                'slug' => 'manager',
                'description' => 'Operational management across hospital departments.',
            ],

[
                'name' => 'Doctor',
                'slug' => 'doctor',
                'description' => 'Doctor access for appointments, consultations and medical services.',
            ],

[
                'name' => 'Receptionist',
                'slug' => 'receptionist',
                'description' => 'Patient registration and appointment management access.',
            ],

[
                'name' => 'Cashier',
                'slug' => 'cashier',
                'description' => 'Billing, invoices, payments and collection management access.',
            ],

[
                'name' => 'Laboratory Assistant',
                'slug' => 'laboratory_assistant',
                'description' => 'Laboratory request processing and result management access.',
            ],

[
                'name' => 'Pharmacist',
                'slug' => 'pharmacist',
                'description' => 'Medicine inventory, prescriptions and dispensing access.',
            ],

[
                'name' => 'Radiology Technician',
                'slug' => 'radiology_technician',
                'description' => 'Radiology scan processing and imaging management access.',
            ],

[
                'name' => 'Radiologist',
                'slug' => 'radiologist',
                'description' => 'Radiology reporting and diagnostic imaging review access.',
            ],

[
                'name' => 'Physiotherapist',
                'slug' => 'physiotherapist',
                'description' => 'Physiotherapy plans, sessions and rehabilitation management access.',
            ],
        ];

foreach ($roles as $role) {
            Role::updateOrCreate(
                [
                    'slug' => $role['slug'],
                ],
                [
                    'name' => $role['name'],
                    'description' => $role['description'],
                ]
            );
        }
    }
}