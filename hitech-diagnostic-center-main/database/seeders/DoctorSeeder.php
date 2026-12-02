<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Doctor;
use App\Models\Role;
use App\Models\Department;
use Illuminate\Support\Facades\Hash;

class DoctorSeeder extends Seeder
{
    public function run(): void
    {

$doctorRole = Role::where(
            'slug',
            'doctor'
        )->first();

$department = Department::where(
            'name',
            'General Medicine'
        )->first();

$user = User::updateOrCreate(

[
                'email'=>'doctor@hitech.com'
            ],

[

'name'=>'Dr. Ahmed Khan',

'password'=>Hash::make('password'),

'phone'=>'03001234567',

'role_id'=>$doctorRole->id,

'department_id'=>$department->id,

'status'=>'active',

]

);

Doctor::updateOrCreate(

[

'user_id'=>$user->id

],

[

'qualification'=>'MBBS, FCPS',

'specialization'=>'General Physician',

'license_number'=>'HIT-DR-001',

'experience_years'=>8,

'biography'=>'Experienced physician at HI TECH Diagnostic Centre.',

'consultation_fee'=>1000,

'availability_schedule'=>[

'days'=>[
                        'Monday',
                        'Tuesday',
                        'Wednesday',
                        'Thursday',
                        'Friday'
                    ],

'time'=>'09:00 AM - 05:00 PM'

]

]

);

}
}