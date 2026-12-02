<?php

namespace Database\Seeders;

use App\Models\Patient;
use App\Models\User;
use Illuminate\Database\Seeder;

class PatientSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('email', 'admin@hitech.com')->firstOrFail();

$patients = [
            [
                'phone' => '03001234501',
                'full_name' => 'Ali Ahmad',
                'date_of_birth' => '1990-05-15',
                'gender' => 'male',
                'address' => 'Tangi, Charsadda',
                'blood_group' => 'O+',
                'emergency_contact_name' => 'Ahmed Khan',
                'emergency_contact_phone' => '03001234502',
                'medical_history' => 'No major history',
            ],

[
                'phone' => '03001234503',
                'full_name' => 'Sara Khan',
                'date_of_birth' => '1995-08-20',
                'gender' => 'female',
                'address' => 'Charsadda',
                'blood_group' => 'A+',
                'emergency_contact_name' => 'Imran Khan',
                'emergency_contact_phone' => '03001234504',
                'medical_history' => 'Allergy history',
            ],

[
                'phone' => '03001234505',
                'full_name' => 'Muhammad Usman',
                'date_of_birth' => '1985-02-10',
                'gender' => 'male',
                'address' => 'Tangi',
                'blood_group' => 'B+',
                'emergency_contact_name' => 'Usman Father',
                'emergency_contact_phone' => '03001234506',
                'medical_history' => 'Diabetes',
            ],

[
                'phone' => '03001234507',
                'full_name' => 'Fatima Noor',
                'date_of_birth' => '2000-11-01',
                'gender' => 'female',
                'address' => 'Charsadda',
                'blood_group' => 'AB+',
                'emergency_contact_name' => 'Noor Ahmed',
                'emergency_contact_phone' => '03001234508',
                'medical_history' => 'Healthy',
            ],
        ];

foreach ($patients as $patient) {
            Patient::updateOrCreate(
                [
                    'phone' => $patient['phone'],
                ],
                [
                    'full_name' => $patient['full_name'],
                    'date_of_birth' => $patient['date_of_birth'],
                    'gender' => $patient['gender'],
                    'address' => $patient['address'],
                    'blood_group' => $patient['blood_group'],
                    'emergency_contact_name' => $patient['emergency_contact_name'],
                    'emergency_contact_phone' => $patient['emergency_contact_phone'],
                    'medical_history' => $patient['medical_history'],
                    'registered_by' => $admin->id,
                ]
            );
        }

$demoPatients = [
            [
                'phone' => '03009990001',
                'full_name' => 'Ahmad Shah',
                'date_of_birth' => '1988-03-12',
                'gender' => 'male',
                'address' => 'Tangi, Charsadda',
                'blood_group' => 'O+',
                'emergency_contact_name' => 'Khan Shah',
                'emergency_contact_phone' => '03009990002',
                'medical_history' => 'Hypertension',
            ],

[
                'phone' => '03009990003',
                'full_name' => 'Ayesha Bibi',
                'date_of_birth' => '1992-07-25',
                'gender' => 'female',
                'address' => 'Charsadda',
                'blood_group' => 'A+',
                'emergency_contact_name' => 'Muhammad Ali',
                'emergency_contact_phone' => '03009990004',
                'medical_history' => 'No major history',
            ],

[
                'phone' => '03009990005',
                'full_name' => 'Bilal Khan',
                'date_of_birth' => '1978-01-18',
                'gender' => 'male',
                'address' => 'Tangi',
                'blood_group' => 'B+',
                'emergency_contact_name' => 'Sajid Khan',
                'emergency_contact_phone' => '03009990006',
                'medical_history' => 'Type 2 Diabetes',
            ],

[
                'phone' => '03009990007',
                'full_name' => 'Maryam Noor',
                'date_of_birth' => '1998-10-05',
                'gender' => 'female',
                'address' => 'Charsadda',
                'blood_group' => 'AB+',
                'emergency_contact_name' => 'Noor Ahmed',
                'emergency_contact_phone' => '03009990008',
                'medical_history' => 'Allergy history',
            ],

[
                'phone' => '03009990009',
                'full_name' => 'Hamza Ali',
                'date_of_birth' => '2002-06-21',
                'gender' => 'male',
                'address' => 'Tangi, Charsadda',
                'blood_group' => 'O-',
                'emergency_contact_name' => 'Aslam Ali',
                'emergency_contact_phone' => '03009990010',
                'medical_history' => 'No known medical history',
            ],

[
                'phone' => '03009990011',
                'full_name' => 'Sana Khan',
                'date_of_birth' => '1987-12-09',
                'gender' => 'female',
                'address' => 'Charsadda',
                'blood_group' => 'B-',
                'emergency_contact_name' => 'Khalid Khan',
                'emergency_contact_phone' => '03009990012',
                'medical_history' => 'Asthma',
            ],
        ];

foreach ($demoPatients as $patient) {
            Patient::updateOrCreate(
                [
                    'phone' => $patient['phone'],
                ],
                [
                    'full_name' => $patient['full_name'],
                    'date_of_birth' => $patient['date_of_birth'],
                    'gender' => $patient['gender'],
                    'address' => $patient['address'],
                    'blood_group' => $patient['blood_group'],
                    'emergency_contact_name' => $patient['emergency_contact_name'],
                    'emergency_contact_phone' => $patient['emergency_contact_phone'],
                    'medical_history' => $patient['medical_history'],
                    'registered_by' => $admin->id,
                ]
            );
        }
    }
}