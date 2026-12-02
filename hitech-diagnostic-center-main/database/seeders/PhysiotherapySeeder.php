<?php

namespace Database\Seeders;

use App\Models\Doctor;
use App\Models\Patient;
use App\Models\PhysiotherapyPlan;
use App\Models\PhysiotherapySession;
use App\Models\User;
use Illuminate\Database\Seeder;

class PhysiotherapySeeder extends Seeder
{
    public function run(): void
    {

$therapist = User::where(
            'email',
            'physio@hitech.com'
        )->first();

        if (!$therapist) {
            $this->command?->warn(
                'Physiotherapist user not found.'
            );

            return;
        }

$doctor = Doctor::first();

$patients = Patient::orderBy('id')
            ->take(4)
            ->get();

        if ($patients->isEmpty()) {
            $this->command?->warn(
                'No patients found.'
            );

            return;
        }

$plans = [
            [
                'condition' => 'Lower Back Pain',
                'goals' => 'Reduce pain, improve mobility and strengthen lower back muscles.',
                'total_sessions_planned' => 8,
                'status' => 'active',
            ],

            [
                'condition' => 'Knee Pain',
                'goals' => 'Improve knee movement, reduce pain and strengthen supporting muscles.',
                'total_sessions_planned' => 10,
                'status' => 'active',
            ],

            [
                'condition' => 'Shoulder Stiffness',
                'goals' => 'Improve shoulder range of motion and reduce stiffness.',
                'total_sessions_planned' => 6,
                'status' => 'completed',
            ],

            [
                'condition' => 'Post Injury Rehabilitation',
                'goals' => 'Restore mobility and strength following previous injury.',
                'total_sessions_planned' => 12,
                'status' => 'active',
            ],
        ];

        foreach ($patients as $index => $patient) {

            $data = $plans[
                $index % count($plans)
            ];

$plan = PhysiotherapyPlan::updateOrCreate(
                [
                    'patient_id' => $patient->id,
                    'condition' => $data['condition'],
                ],
                [
                    'doctor_id' => $doctor?->id,
                    'therapist_id' => $therapist->id,
                    'goals' => $data['goals'],
                    'total_sessions_planned' =>
                        $data['total_sessions_planned'],
                    'status' => $data['status'],
                ]
            );

$sessionCount = min(
                $plan->total_sessions_planned,
                4
            );

            for ($sessionNumber = 1; $sessionNumber <= $sessionCount; $sessionNumber++) {

                $status = match ($sessionNumber) {
                    1, 2 => 'completed',
                    3 => 'scheduled',
                    default => 'scheduled',
                };

                $sessionDate = now()
                    ->subDays(
                        ($sessionCount - $sessionNumber) * 3
                    )
                    ->setTime(10, 0);

$therapistNotes = $status === 'completed'
                    ? 'Patient attended the physiotherapy session. Exercises performed under supervision.'
                    : null;

                $progressNotes = $status === 'completed'
                    ? 'Patient showing gradual improvement in mobility and pain level.'
                    : null;

PhysiotherapySession::updateOrCreate(
                    [
                        'physiotherapy_plan_id' => $plan->id,
                        'session_date' => $sessionDate,
                    ],
                    [
                        'therapist_notes' => $therapistNotes,
                        'progress_notes' => $progressNotes,
                        'status' => $status,
                    ]
                );
            }
        }
    }
}