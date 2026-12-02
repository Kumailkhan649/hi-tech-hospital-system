<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Medicine;

class MedicineSeeder extends Seeder
{
    public function run(): void
    {

$medicines = [

[
                'name'=>'Paracetamol 500mg',
                'category'=>'Tablet',
                'unit'=>'tablet',
                'quantity'=>500,
                'purchase_price'=>5,
                'sale_price'=>10,
                'expiry_date'=>'2027-12-31',
                'batch_number'=>'PCM-001',
            ],

[
                'name'=>'Amoxicillin 500mg',
                'category'=>'Antibiotic',
                'unit'=>'capsule',
                'quantity'=>300,
                'purchase_price'=>15,
                'sale_price'=>25,
                'expiry_date'=>'2027-06-30',
                'batch_number'=>'AMX-002',
            ],

[
                'name'=>'Cough Syrup',
                'category'=>'Syrup',
                'unit'=>'bottle',
                'quantity'=>80,
                'purchase_price'=>120,
                'sale_price'=>180,
                'expiry_date'=>'2026-11-30',
                'batch_number'=>'CS-003',
            ],

[
                'name'=>'Vitamin D Injection',
                'category'=>'Injection',
                'unit'=>'injection',
                'quantity'=>50,
                'purchase_price'=>200,
                'sale_price'=>300,
                'expiry_date'=>'2027-03-31',
                'batch_number'=>'VD-004',
            ],

[
                'name'=>'Insulin Injection',
                'category'=>'Injection',
                'unit'=>'injection',
                'quantity'=>5,
                'purchase_price'=>500,
                'sale_price'=>700,
                'expiry_date'=>'2026-10-31',
                'batch_number'=>'INS-005',
            ],

];

foreach($medicines as $medicine){

Medicine::updateOrCreate(

[
                    'batch_number'=>$medicine['batch_number']
                ],

$medicine

);

}

}
}