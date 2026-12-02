<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ConsultationResource;
use App\Models\Appointment;
use App\Models\Consultation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ConsultationController extends Controller
{
    public function store(Request $request, Appointment $appointment)
    {
        $user = $request->user();

if (
            $user->role->slug === 'doctor' &&
            $user->doctor &&
            $appointment->doctor_id !== $user->doctor->id
        ) {

            return response()->json([
                'message'=>'Forbidden. This is not your appointment.'
            ],403);

        }

if ($appointment->consultation) {

            return response()->json([
                'message'=>'A consultation already exists for this appointment.'
            ],422);

        }

$validator = Validator::make($request->all(), [

            'symptoms'=>'nullable|string',

            'examination_notes'=>'nullable|string',

            'diagnosis'=>'nullable|string',

            'treatment_plan'=>'nullable|string',

            'notes'=>'nullable|string',

'prescriptions'=>'nullable|array',

'prescriptions.*.medicine_id'=>'nullable|exists:medicines,id',

            'prescriptions.*.medicine_name'=>'required_without:prescriptions.*.medicine_id|string',

            'prescriptions.*.dosage'=>'nullable|string',

            'prescriptions.*.frequency'=>'nullable|string',

            'prescriptions.*.duration'=>'nullable|string',

            'prescriptions.*.instructions'=>'nullable|string',

        ]);

if ($validator->fails()) {

            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);

        }

$consultation = DB::transaction(function () use ($request,$appointment) {

$consultation = Consultation::create([

                'appointment_id'=>$appointment->id,

                'patient_id'=>$appointment->patient_id,

                'doctor_id'=>$appointment->doctor_id,

                'symptoms'=>$request->symptoms,

                'examination_notes'=>$request->examination_notes,

                'diagnosis'=>$request->diagnosis,

                'treatment_plan'=>$request->treatment_plan,

                'notes'=>$request->notes,

            ]);

if ($request->filled('prescriptions')) {

foreach ($request->prescriptions as $prescription) {

$consultation->prescriptions()->create([

                        'medicine_id'=>$prescription['medicine_id'] ?? null,

                        'medicine_name'=>$prescription['medicine_name'] ?? null,

                        'dosage'=>$prescription['dosage'] ?? null,

                        'frequency'=>$prescription['frequency'] ?? null,

                        'duration'=>$prescription['duration'] ?? null,

                        'instructions'=>$prescription['instructions'] ?? null,

                    ]);

}

            }

$appointment->update([
                'status'=>'completed'
            ]);

return $consultation;

        });

return response()->json(

            new ConsultationResource(

                $consultation->load([

                    'patient',

                    'doctor.user',

                    'prescriptions.medicine'

                ])

            ),

            201

        );
    }

public function show(Consultation $consultation)
    {

        return new ConsultationResource(

            $consultation->load([

                'patient',

                'doctor.user',

                'prescriptions.medicine',

                'appointment'

            ])

        );

    }

public function update(Request $request, Consultation $consultation)
    {

        $user = $request->user();

if (
            $user->role->slug === 'doctor' &&
            $user->doctor &&
            $consultation->doctor_id !== $user->doctor->id
        ) {

            return response()->json([
                'message'=>'Forbidden. This is not your consultation.'
            ],403);

        }

$validator = Validator::make($request->all(), [

            'symptoms'=>'nullable|string',

            'examination_notes'=>'nullable|string',

            'diagnosis'=>'nullable|string',

            'treatment_plan'=>'nullable|string',

            'notes'=>'nullable|string',

        ]);

if ($validator->fails()) {

            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);

        }

$consultation->update($request->only([

            'symptoms',
            'examination_notes',
            'diagnosis',
            'treatment_plan',
            'notes'

        ]));

return new ConsultationResource(

            $consultation->load([

                'patient',

                'doctor.user',

                'prescriptions.medicine'

            ])

        );

    }
}