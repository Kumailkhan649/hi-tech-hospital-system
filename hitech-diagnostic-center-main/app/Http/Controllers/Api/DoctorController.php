<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Doctor;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class DoctorController extends Controller
{

public function index()
    {
        $doctors = Doctor::with('user:id,name,email,phone,profile_picture,status')->get();

        return response()->json(['doctors' => $doctors]);
    }

public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
            'phone' => 'nullable|string|max:20',
            'qualification' => 'nullable|string',
            'specialization' => 'nullable|string',
            'license_number' => 'nullable|string|unique:doctors,license_number',
            'experience_years' => 'nullable|integer|min:0',
            'biography' => 'nullable|string',
            'consultation_fee' => 'nullable|numeric|min:0',
            'availability_schedule' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $doctorRole = Role::where('slug', 'doctor')->first();

        if (! $doctorRole) {
            return response()->json([
                'message' => 'Doctor role does not exist yet. Create it first.',
            ], 422);
        }

        $doctor = DB::transaction(function () use ($request, $doctorRole) {
            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make($request->password),
                'phone' => $request->phone,
                'role_id' => $doctorRole->id,
                'status' => 'active',
            ]);

            return Doctor::create([
                'user_id' => $user->id,
                'qualification' => $request->qualification,
                'specialization' => $request->specialization,
                'license_number' => $request->license_number,
                'experience_years' => $request->experience_years,
                'biography' => $request->biography,
                'consultation_fee' => $request->consultation_fee ?? 0,
                'availability_schedule' => $request->availability_schedule,
            ]);
        });

        return response()->json([
            'message' => 'Doctor created successfully',
            'doctor' => $doctor->load('user:id,name,email,phone,profile_picture,status'),
        ], 201);
    }

    public function show(Doctor $doctor)
    {
        return response()->json([
            'doctor' => $doctor->load('user:id,name,email,phone,profile_picture,status'),
        ]);
    }

    public function update(Request $request, Doctor $doctor)
    {
        $validator = Validator::make($request->all(), [
            'qualification' => 'nullable|string',
            'specialization' => 'nullable|string',
            'license_number' => 'nullable|string|unique:doctors,license_number,' . $doctor->id,
            'experience_years' => 'nullable|integer|min:0',
            'biography' => 'nullable|string',
            'consultation_fee' => 'nullable|numeric|min:0',
            'availability_schedule' => 'nullable|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $doctor->update($validator->validated());

        return response()->json([
            'message' => 'Doctor profile updated successfully',
            'doctor' => $doctor->load('user:id,name,email,phone,profile_picture,status'),
        ]);
    }

public function destroy(Doctor $doctor)
    {
        $doctor->user->update(['status' => 'suspended']);

        return response()->json([
            'message' => 'Doctor account suspended successfully',
        ]);
    }
}