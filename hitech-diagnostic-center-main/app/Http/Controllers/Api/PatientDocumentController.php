<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PatientDocumentResource;
use App\Models\Patient;
use App\Models\PatientDocument;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class PatientDocumentController extends Controller
{
    public function index(Patient $patient)
    {
        return PatientDocumentResource::collection(
            $patient->documents()
                ->latest()
                ->get()
        );
    }

public function store(Request $request, Patient $patient)
    {
        $validator = Validator::make($request->all(), [
            'title' => 'required|string|max:255',
            'file' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120',
        ]);

if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

$file = $request->file('file');

        $path = $file->store(
            'patients/'.$patient->id.'/documents',
            'public'
        );

$document = PatientDocument::create([
            'patient_id' => $patient->id,
            'title' => $request->title,
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'file_type' => $file->getMimeType(),
            'uploaded_by' => $request->user()->id,
        ]);

return response()->json(
            new PatientDocumentResource($document),
            201
        );
    }

public function update(
        Request $request,
        Patient $patient,
        PatientDocument $document
    ) {
        if ($document->patient_id !== $patient->id) {
            return response()->json([
                'message' => 'Document does not belong to this patient'
            ], 403);
        }

$validator = Validator::make($request->all(), [
            'title' => 'sometimes|required|string|max:255',
            'file' => 'sometimes|file|mimes:pdf,jpg,jpeg,png|max:5120',
        ]);

if ($validator->fails()) {
            return response()->json([
                'message' => 'Validation failed',
                'errors' => $validator->errors()
            ], 422);
        }

if ($request->hasFile('file')) {

            if ($document->file_path) {
                Storage::disk('public')
                    ->delete($document->file_path);
            }

$file = $request->file('file');

            $path = $file->store(
                'patients/'.$patient->id.'/documents',
                'public'
            );

$document->update([
                'file_name' => $file->getClientOriginalName(),
                'file_path' => $path,
                'file_type' => $file->getMimeType(),
            ]);
        }

if ($request->filled('title')) {
            $document->update([
                'title' => $request->title
            ]);
        }

return new PatientDocumentResource($document);
    }

public function destroy(
        Patient $patient,
        PatientDocument $document
    ) {
        if ($document->patient_id !== $patient->id) {
            return response()->json([
                'message' => 'Document does not belong to this patient'
            ], 403);
        }

if ($document->file_path) {
            Storage::disk('public')
                ->delete($document->file_path);
        }

$document->delete();

return response()->json([
            'message' => 'Document deleted successfully'
        ]);
    }
}