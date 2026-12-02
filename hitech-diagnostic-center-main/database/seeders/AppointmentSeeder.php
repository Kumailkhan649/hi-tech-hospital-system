<?php

namespace Database\Seeders;

use App\Models\Appointment;
use App\Models\Consultation;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\User;
use Illuminate\Database\Seeder;

class AppointmentSeeder extends Seeder
{
    public function run(): void
    {

$doctor = Doctor::whereHas('user', function ($query) {
            $query->where('email', 'doctor@hitech.com');
        })->firstOrFail();

$admin = User::where(
            'email',
            'admin@hitech.com'
        )->firstOrFail();

$patients = Patient::orderBy('id')
            ->take(10)
            ->get();

if ($patients->isEmpty()) {
            return;
        }

foreach ($patients as $index => $patient) {

$appointmentDate = now()
                ->startOfDay()
                ->addDays($index)
                ->setTime(
                    9 + ($index % 6),
                    0
                );

$status = match ($index % 4) {
                0 => 'completed',
                1 => 'completed',
                2 => 'waiting',
                default => 'in_progress',
            };

$appointment = Appointment::updateOrCreate(
                [
                    'patient_id' => $patient->id,
                    'doctor_id' => $doctor->id,
                    'appointment_date' => $appointmentDate,
                ],
                [
                    'status' => $status,
                    'created_by' => $admin->id,
                ]
            );

if ($appointment->status === 'completed') {

Consultation::updateOrCreate(
                    [
                        'appointment_id' => $appointment->id,
                    ],
                    [
                        'patient_id' => $patient->id,
                        'doctor_id' => $doctor->id,

'symptoms' =>
                            'Fever, headache and general weakness',

'examination_notes' =>
                            'Patient examined successfully. Vital signs reviewed.',

'diagnosis' =>
                            'Seasonal infection',

'treatment_plan' =>
                            'Medication prescribed with rest and follow-up after one week.',

'notes' =>
                            'Patient advised adequate rest, hydration and follow-up if symptoms persist.',
                    ]
                );
            }
        }
    }
}