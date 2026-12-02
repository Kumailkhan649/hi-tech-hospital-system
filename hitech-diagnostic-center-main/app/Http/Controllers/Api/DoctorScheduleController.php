<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Doctor;
use App\Models\DoctorSchedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DoctorScheduleController extends Controller
{
    public function index(Doctor $doctor)
    {
        return response()->json([
            'schedules' => $doctor->schedules()
                ->orderByRaw("FIELD(day,'monday','tuesday','wednesday','thursday','friday','saturday','sunday')")
                ->get()
        ]);
    }

    public function store(Request $request, Doctor $doctor)
    {
        $validator = Validator::make($request->all(), [
            'day' => 'required|in:monday,tuesday,wednesday,thursday,friday,saturday,sunday',
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'required|date_format:H:i|after:start_time',
            'break_start_time' => 'nullable|date_format:H:i',
            'break_end_time' => 'nullable|date_format:H:i|after:break_start_time',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        $exists = DoctorSchedule::where('doctor_id', $doctor->id)
            ->where('day', $request->day)
            ->exists();

        if ($exists) {
            return response()->json([
                'message' => 'Schedule already exists for this day'
            ], 422);
        }

        $schedule = $doctor->schedules()->create([
            'day' => $request->day,
            'start_time' => $request->start_time,
            'end_time' => $request->end_time,
            'break_start_time' => $request->break_start_time,
            'break_end_time' => $request->break_end_time,
            'is_active' => true,
        ]);

        return response()->json([
            'message' => 'Doctor schedule created successfully',
            'schedule' => $schedule
        ], 201);
    }

    public function update(Request $request, DoctorSchedule $doctorSchedule)
    {
        $validator = Validator::make($request->all(), [
            'day' => 'sometimes|required|in:monday,tuesday,wednesday,thursday,friday,saturday,sunday',
            'start_time' => 'sometimes|required|date_format:H:i',
            'end_time' => 'sometimes|required|date_format:H:i',
            'break_start_time' => 'nullable|date_format:H:i',
            'break_end_time' => 'nullable|date_format:H:i',
            'is_active' => 'sometimes|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

        if ($request->filled('start_time') && $request->filled('end_time')) {
            if ($request->end_time <= $request->start_time) {
                return response()->json([
                    'message' => 'End time must be after start time'
                ], 422);
            }
        }

        $doctorSchedule->update(
            $request->only([
                'day',
                'start_time',
                'end_time',
                'break_start_time',
                'break_end_time',
                'is_active'
            ])
        );

        return response()->json([
            'message' => 'Doctor schedule updated successfully',
            'schedule' => $doctorSchedule
        ]);
    }

    public function destroy(DoctorSchedule $doctorSchedule)
    {
        $doctorSchedule->delete();

        return response()->json([
            'message' => 'Doctor schedule deleted successfully'
        ]);
    }
}