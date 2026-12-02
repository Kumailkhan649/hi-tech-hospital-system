<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AppointmentResource;
use App\Models\Appointment;
use App\Models\DoctorSchedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Carbon\Carbon;

class AppointmentController extends Controller
{
    public function index(Request $request)
    {
        $query = Appointment::with([
            'patient:id,patient_id,full_name,phone',
            'doctor.user:id,name',
            'consultation'
        ]);

        $user = $request->user();

        if ($user->role->slug === 'doctor' && $user->doctor) {
            $query->where(
                'doctor_id',
                $user->doctor->id
            );
        }

        if ($request->filled('status')) {
            $query->where(
                'status',
                $request->status
            );
        }

        if ($request->filled('date')) {
            $query->whereDate(
                'appointment_date',
                $request->date
            );
        }

        return AppointmentResource::collection(
            $query
                ->orderBy('appointment_date')
                ->paginate(20)
        );
    }

public function store(Request $request)
{
    $validator = Validator::make($request->all(), [
        'patient_id' => 'required|exists:patients,id',
        'doctor_id' => 'required|exists:doctors,id',
        'appointment_date' => 'required|date',
        'appointment_time' => 'required',
    ]);

if ($validator->fails()) {
        return response()->json([
            'message' => 'Validation failed',
            'errors' => $validator->errors()
        ], 422);
    }

$appointmentTime = Carbon::parse(
        $request->appointment_date . ' ' . $request->appointment_time
    );

$day = strtolower(
        $appointmentTime->format('l')
    );

$schedule = DoctorSchedule::where('doctor_id', $request->doctor_id)
        ->where('day', $day)
        ->where('is_active', true)
        ->first();

if (!$schedule) {
        return response()->json([
            'message' => 'Doctor is not available on this day'
        ], 422);
    }

$time = $appointmentTime->format('H:i');

if (
        $time < $schedule->start_time ||
        $time > $schedule->end_time
    ) {
        return response()->json([
            'message' => 'Appointment time is outside doctor working hours'
        ], 422);
    }

if (
        $schedule->break_start_time &&
        $schedule->break_end_time &&
        $time >= $schedule->break_start_time &&
        $time <= $schedule->break_end_time
    ) {
        return response()->json([
            'message' => 'Doctor is unavailable during break time'
        ], 422);
    }

$exists = Appointment::where('doctor_id', $request->doctor_id)
        ->whereIn('status', [
            'waiting',
            'in_progress'
        ])
        ->whereBetween(
            'appointment_date',
            [
                $appointmentTime->copy()->subMinutes(30),
                $appointmentTime->copy()->addMinutes(30)
            ]
        )
        ->exists();

if ($exists) {
        return response()->json([
            'message' => 'Doctor already has another appointment around this time'
        ], 422);
    }

$appointment = Appointment::create([
        'patient_id' => $request->patient_id,
        'doctor_id' => $request->doctor_id,
        'appointment_date' => $appointmentTime,
        'status' => 'waiting',
        'created_by' => $request->user()->id,
    ]);

return response()->json(
        new AppointmentResource(
            $appointment->load([
                'patient',
                'doctor.user',
                'consultation'
            ])
        ),
        201
    );
}

    public function show(Appointment $appointment)
    {
        return new AppointmentResource(
            $appointment->load([
                'patient',
                'doctor.user',
                'consultation.prescriptions'
            ])
        );
    }

public function update(Request $request, Appointment $appointment)
    {
        $validator = Validator::make($request->all(), [
            'status'=>'required|in:waiting,in_progress,completed,cancelled',
            'appointment_date'=>'sometimes|date',
        ]);

if ($validator->fails()) {
            return response()->json([
                'message'=>'Validation failed',
                'errors'=>$validator->errors()
            ],422);
        }

$appointment->update(
            $request->only([
                'status',
                'appointment_date'
            ])
        );

return new AppointmentResource(
            $appointment->load([
                'patient',
                'doctor.user'
            ])
        );
    }

public function destroy(Appointment $appointment)
    {
        $appointment->update([
            'status'=>'cancelled'
        ]);

        return response()->json([
            'message'=>'Appointment cancelled successfully'
        ]);
    }
}