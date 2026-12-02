<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([

RoleSeeder::class,
            PermissionSeeder::class,
            DepartmentSeeder::class,
            HospitalSettingSeeder::class,

UserSeeder::class,
            DoctorSeeder::class,

PatientSeeder::class,
            AppointmentSeeder::class,

MedicineSeeder::class,
            PrescriptionSeeder::class,
            DispensedMedicineSeeder::class,

LabRequestSeeder::class,

RadiologyRequestSeeder::class,

PhysiotherapySeeder::class,

InvoiceSeeder::class,
            PaymentSeeder::class,

        ]);
    }
}