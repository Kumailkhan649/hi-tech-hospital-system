<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Consultation;
use App\Models\Medicine;
use App\Models\Prescription;
use Illuminate\Http\Request;

class PrescriptionController extends Controller
{

private function canAccessConsultation(
        Request $request,
        Consultation $consultation
    ): bool {
        $user = $request->user();

        if (!$user || !$user->role) {
            return false;
        }

        $role = $user->role->slug;

if ($role === 'super-admin') {
            return true;
        }

if (in_array($role, [
            'admin',
            'manager',
        ], true)) {
            return true;
        }

if ($role === 'doctor') {
            return $user->doctor
                && (int) $consultation->doctor_id ===
                    (int) $user->doctor->id;
        }

        return false;
    }

private function canAccessPrescription(
        Request $request,
        Prescription $prescription
    ): bool {
        $prescription->loadMissing('consultation');

        if (!$prescription->consultation) {
            return false;
        }

        return $this->canAccessConsultation(
            $request,
            $prescription->consultation
        );
    }

public function index(
        Request $request,
        Consultation $consultation
    ) {
        if (!$this->canAccessConsultation(
            $request,
            $consultation
        )) {
            return response()->json([
                'message' => 'You are not authorized to access this consultation.',
            ], 403);
        }

        return response()->json([
            'prescriptions' => $consultation
                ->prescriptions()
                ->with('medicine')
                ->latest()
                ->get(),
        ]);
    }

public function store(
        Request $request,
        Consultation $consultation
    ) {
        if (!$this->canAccessConsultation(
            $request,
            $consultation
        )) {
            return response()->json([
                'message' => 'You are not authorized to access this consultation.',
            ], 403);
        }

        $validated = $request->validate([
            'medicine_id' => [
                'nullable',
                'integer',
                'exists:medicines,id',
            ],

            'medicine_name' => [
                'required',
                'string',
                'max:255',
            ],

            'dosage' => [
                'nullable',
                'string',
                'max:255',
            ],

            'frequency' => [
                'nullable',
                'string',
                'max:255',
            ],

            'duration' => [
                'nullable',
                'string',
                'max:255',
            ],

            'instructions' => [
                'nullable',
                'string',
                'max:2000',
            ],
        ]);

if (!empty($validated['medicine_id'])) {

            $medicine = Medicine::findOrFail(
                $validated['medicine_id']
            );

            $validated['medicine_name'] = $medicine->name;
        }

        $prescription = $consultation
            ->prescriptions()
            ->create($validated);

        return response()->json([
            'message' => 'Prescription created successfully.',
            'prescription' => $prescription->load('medicine'),
        ], 201);
    }

public function update(
        Request $request,
        Prescription $prescription
    ) {
        if (!$this->canAccessPrescription(
            $request,
            $prescription
        )) {
            return response()->json([
                'message' => 'You are not authorized to update this prescription.',
            ], 403);
        }

        $validated = $request->validate([
            'medicine_id' => [
                'nullable',
                'integer',
                'exists:medicines,id',
            ],

            'medicine_name' => [
                'sometimes',
                'required',
                'string',
                'max:255',
            ],

            'dosage' => [
                'nullable',
                'string',
                'max:255',
            ],

            'frequency' => [
                'nullable',
                'string',
                'max:255',
            ],

            'duration' => [
                'nullable',
                'string',
                'max:255',
            ],

            'instructions' => [
                'nullable',
                'string',
                'max:2000',
            ],
        ]);

if (
            array_key_exists(
                'medicine_id',
                $validated
            ) &&
            $validated['medicine_id']
        ) {
            $medicine = Medicine::findOrFail(
                $validated['medicine_id']
            );

            $validated['medicine_name'] = $medicine->name;
        }

        $prescription->update($validated);

        return response()->json([
            'message' => 'Prescription updated successfully.',
            'prescription' => $prescription
                ->fresh()
                ->load('medicine'),
        ]);
    }

public function destroy(
        Request $request,
        Prescription $prescription
    ) {
        if (!$this->canAccessPrescription(
            $request,
            $prescription
        )) {
            return response()->json([
                'message' => 'You are not authorized to delete this prescription.',
            ], 403);
        }

        $prescription->delete();

        return response()->json([
            'message' => 'Prescription deleted successfully.',
        ]);
    }
}
