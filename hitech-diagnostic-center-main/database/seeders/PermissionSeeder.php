<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {

$permissions = [

'manage users',
            'view users',
            'create users',
            'edit users',
            'delete users',

'view patients',
            'create patients',
            'edit patients',
            'delete patients',

'view appointments',
            'create appointments',
            'edit appointments',
            'delete appointments',

'view consultations',
            'create consultations',

'view lab requests',
            'create lab requests',
            'upload lab results',

'view radiology requests',
            'upload radiology reports',

'manage medicines',
            'dispense medicines',

'view invoices',
            'create invoices',
            'manage payments',

'view reports',

'manage settings',
        ];

foreach ($permissions as $permission) {

            $slug = str_replace(' ', '-', $permission);

            $words = explode(' ', $permission);

            $module = match (true) {
                str_contains($permission, 'user') => 'users',
                str_contains($permission, 'patient') => 'patients',
                str_contains($permission, 'appointment') => 'appointments',
                str_contains($permission, 'consultation') => 'consultations',
                str_contains($permission, 'lab') => 'laboratory',
                str_contains($permission, 'radiology') => 'radiology',
                str_contains($permission, 'medicine') => 'pharmacy',
                str_contains($permission, 'invoice'),
                str_contains($permission, 'payment') => 'billing',
                str_contains($permission, 'report') => 'reports',
                str_contains($permission, 'setting') => 'settings',
                default => 'general',
            };

            Permission::updateOrCreate(
                [
                    'slug' => $slug,
                ],
                [
                    'name' => $permission,
                    'module' => $module,
                    'description' => ucfirst($permission),
                ]
            );
        }

$superAdmin = Role::where('slug', 'super-admin')->first();

        if ($superAdmin) {
            $superAdmin->permissions()->sync(
                Permission::pluck('id')->toArray()
            );
        }

$admin = Role::where('slug', 'admin')->first();

        if ($admin) {
            $admin->permissions()->sync(
                Permission::pluck('id')->toArray()
            );
        }

$manager = Role::where('slug', 'manager')->first();

        if ($manager) {
            $managerPermissions = [
                'view-users',

                'view-patients',
                'create-patients',
                'edit-patients',

                'view-appointments',
                'create-appointments',
                'edit-appointments',

                'view-consultations',

                'view-lab-requests',

                'view-radiology-requests',

                'manage-medicines',

                'view-invoices',
                'view-reports',
            ];

            $manager->permissions()->sync(
                Permission::whereIn('slug', $managerPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$doctor = Role::where('slug', 'doctor')->first();

        if ($doctor) {
            $doctorPermissions = [
                'view-patients',
                'create-patients',
                'edit-patients',

                'view-appointments',
                'edit-appointments',

                'view-consultations',
                'create-consultations',

                'view-lab-requests',
                'create-lab-requests',

                'view-radiology-requests',
            ];

            $doctor->permissions()->sync(
                Permission::whereIn('slug', $doctorPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$receptionist = Role::where('slug', 'receptionist')->first();

        if ($receptionist) {
            $receptionistPermissions = [
                'view-patients',
                'create-patients',
                'edit-patients',

                'view-appointments',
                'create-appointments',
                'edit-appointments',
            ];

            $receptionist->permissions()->sync(
                Permission::whereIn('slug', $receptionistPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$cashier = Role::where('slug', 'cashier')->first();

        if ($cashier) {
            $cashierPermissions = [
                'view-patients',

                'view-invoices',
                'create-invoices',

                'manage-payments',

                'view-reports',
            ];

            $cashier->permissions()->sync(
                Permission::whereIn('slug', $cashierPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$laboratoryAssistant = Role::where(
            'slug',
            'laboratory_assistant'
        )->first();

        if ($laboratoryAssistant) {
            $laboratoryPermissions = [
                'view-patients',

                'view-lab-requests',
                'create-lab-requests',
                'upload-lab-results',
            ];

            $laboratoryAssistant->permissions()->sync(
                Permission::whereIn('slug', $laboratoryPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$radiologyTechnician = Role::where(
            'slug',
            'radiology_technician'
        )->first();

        if ($radiologyTechnician) {
            $radiologyPermissions = [
                'view-patients',

                'view-radiology-requests',
                'upload-radiology-reports',
            ];

            $radiologyTechnician->permissions()->sync(
                Permission::whereIn('slug', $radiologyPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$radiologist = Role::where(
            'slug',
            'radiologist'
        )->first();

        if ($radiologist) {
            $radiologistPermissions = [
                'view-patients',

                'view-radiology-requests',
                'upload-radiology-reports',

                'view-reports',
            ];

            $radiologist->permissions()->sync(
                Permission::whereIn('slug', $radiologistPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }

$physiotherapist = Role::where(
            'slug',
            'physiotherapist'
        )->first();

        if ($physiotherapist) {
            $physiotherapistPermissions = [
                'view-patients',
                'view-appointments',
                'view-consultations',
                'create-consultations',
            ];

            $physiotherapist->permissions()->sync(
                Permission::whereIn('slug', $physiotherapistPermissions)
                    ->pluck('id')
                    ->toArray()
            );
        }
    }
}