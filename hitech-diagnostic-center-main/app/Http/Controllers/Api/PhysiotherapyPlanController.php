<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PhysiotherapyPlan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use App\Http\Resources\PhysiotherapyPlanResource;

class PhysiotherapyPlanController extends Controller
{

    public function index(Request $request)
    {
        $query = PhysiotherapyPlan::with([
            'patient:id,patient_id,full_name',
            'therapist:id,name',
            'doctor.user:id,name'
        ]);

$user = $request->user();

if ($user->role->slug === 'physiotherapist') {

            $query->where('therapist_id', $user->id);

        }

if ($request->filled('status')) {

            $query->where('status', $request->status);

        }

$plans = $query
            ->orderByDesc('created_at')
            ->paginate(20);

return PhysiotherapyPlanResource::collection($plans);
    }

public function store(Request $request)
    {

        $validator = Validator::make($request->all(), [

            'patient_id' => 'required|exists:patients,id',

            'doctor_id' => 'nullable|exists:doctors,id',

            'therapist_id' => 'required|exists:users,id',

            'condition' => 'required|string|max:255',

            'goals' => 'nullable|string',

            'total_sessions_planned' => 'required|integer|min:1',

        ]);

if ($validator->fails()) {

            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);

        }

$plan = PhysiotherapyPlan::create([

            'patient_id'=>$request->patient_id,

            'doctor_id'=>$request->doctor_id,

            'therapist_id'=>$request->therapist_id,

            'condition'=>$request->condition,

            'goals'=>$request->goals,

            'total_sessions_planned'=>$request->total_sessions_planned,

            'status'=>'active',

        ]);

return response()->json(

            new PhysiotherapyPlanResource(

                $plan->load([

                    'patient',

                    'therapist',

                    'doctor.user'

                ])

            ),

            201

        );

    }

public function show(PhysiotherapyPlan $physiotherapyPlan)
    {

        return new PhysiotherapyPlanResource(

            $physiotherapyPlan->load([

                'patient',

                'therapist',

                'doctor.user',

                'sessions'

            ])

        );

    }

public function update(Request $request, PhysiotherapyPlan $physiotherapyPlan)
    {

        $validator = Validator::make($request->all(), [

            'condition'=>'required|string|max:255',

            'goals'=>'nullable|string',

            'total_sessions_planned'=>'required|integer|min:1',

            'status'=>'required|in:active,completed,discontinued',

        ]);

if ($validator->fails()) {

            return response()->json([

                'message'=>'Validation failed',

                'errors'=>$validator->errors()

            ],422);

        }

$physiotherapyPlan->update([

            'condition'=>$request->condition,

            'goals'=>$request->goals,

            'total_sessions_planned'=>$request->total_sessions_planned,

            'status'=>$request->status,

        ]);

return new PhysiotherapyPlanResource(

            $physiotherapyPlan

        );

    }

public function destroy(PhysiotherapyPlan $physiotherapyPlan)
    {

        $physiotherapyPlan->delete();

return response()->json([

            'message'=>'Physiotherapy plan deleted successfully'

        ]);

    }

}