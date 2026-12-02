<?php

namespace Database\Seeders;

use App\Models\HospitalSetting;
use Illuminate\Database\Seeder;

class HospitalSettingSeeder extends Seeder
{
    public function run(): void
    {
        HospitalSetting::updateOrCreate(
            [
                'hospital_name' => 'HI TECH DIAGNOSTIC CENTRE',
            ],
            [
                'address' => 'Hospital Road, Tangi, Opposite Grid Station, Tangi District Charsadda',
                'phone' => null,
                'email' => null,
                'logo' => null,
                'currency' => 'PKR',
                'timezone' => 'Asia/Karachi',
                'receipt_footer_text' => 'Thank you for choosing HI TECH DIAGNOSTIC CENTRE. We wish you good health.',
            ]
        );
    }
}