<?php

namespace Database\Seeders;

use App\Models\Department;
use Illuminate\Database\Seeder;

class DepartmentSeeder extends Seeder
{
    public function run(): void
    {
        $departments = [
            [
                'name' => 'Administration',
                'description' => 'Hospital administration, management and system operations.',
                'status' => 'active',
            ],

[
                'name' => 'Reception',
                'description' => 'Patient registration, appointments and front desk operations.',
                'status' => 'active',
            ],

[
                'name' => 'General Medicine',
                'description' => 'General medical consultation and patient care services.',
                'status' => 'active',
            ],

[
                'name' => 'Laboratory',
                'description' => 'Laboratory testing, sample processing and diagnostic results.',
                'status' => 'active',
            ],

[
                'name' => 'Radiology',
                'description' => 'Radiology, imaging, scans and diagnostic reporting.',
                'status' => 'active',
            ],

[
                'name' => 'Pharmacy',
                'description' => 'Medicine inventory, prescriptions and medicine dispensing.',
                'status' => 'active',
            ],

[
                'name' => 'Physiotherapy',
                'description' => 'Physiotherapy treatment plans, sessions and patient rehabilitation.',
                'status' => 'active',
            ],

[
                'name' => 'Billing & Accounts',
                'description' => 'Invoices, payments, billing and financial reporting.',
                'status' => 'active',
            ],
        ];

foreach ($departments as $department) {
            Department::updateOrCreate(
                [
                    'name' => $department['name'],
                ],
                [
                    'description' => $department['description'],
                    'status' => $department['status'],
                ]
            );
        }
    }
}