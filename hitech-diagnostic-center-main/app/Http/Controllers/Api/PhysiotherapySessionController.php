<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PhysiotherapyPlan;
use App\Models\PhysiotherapySession;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use App\Http\Resources\PhysiotherapySessionResource;

class PhysiotherapySessionController extends Controller
{

public function store(Request $request, PhysiotherapyPlan $physiotherapyPlan)
    {

        $validator = Validator::make($request->all(), [

            'session_date'=>'required|date',

        ]);

if ($validator->fails()) {

            return response()->json([

                'message'=>'Validation failed',

                'errors'=>$validator->errors()

            ],422);

        }

$session = $physiotherapyPlan->sessions()->create([

            'session_date'=>$request->session_date,

            'status'=>'scheduled',

        ]);

return response()->json(

            new PhysiotherapySessionResource($session),

            201

        );

    }

public function show(PhysiotherapySession $session)
    {

        return new PhysiotherapySessionResource(

            $session->load([

                'plan.patient'

            ])

        );

    }

public function update(Request $request, PhysiotherapySession $session)
    {

        $validator = Validator::make($request->all(), [

            'status'=>'required|in:scheduled,completed,missed',

            'therapist_notes'=>'nullable|string',

            'progress_notes'=>'nullable|string',

        ]);

if ($validator->fails()) {

            return response()->json([

                'message'=>'Validation failed',

                'errors'=>$validator->errors()

            ],422);

        }

$session->update([

            'status'=>$request->status,

            'therapist_notes'=>$request->therapist_notes,

            'progress_notes'=>$request->progress_notes,

        ]);

return new PhysiotherapySessionResource($session);

    }

public function destroy(PhysiotherapySession $session)
    {

        $session->delete();

return response()->json([

            'message'=>'Session deleted successfully'

        ]);

    }

}