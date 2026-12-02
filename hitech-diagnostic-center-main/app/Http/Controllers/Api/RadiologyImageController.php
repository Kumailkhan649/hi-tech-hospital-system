<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RadiologyImageResource;
use App\Models\RadiologyImage;
use App\Models\RadiologyRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RadiologyImageController extends Controller
{

public function index(
        Request $request,
        RadiologyRequest $radiologyRequest
    ) {
        if (!$this->canAccessRequest($request, $radiologyRequest)) {
            return response()->json([
                'message' => 'You are not authorized to access this radiology request.',
            ], 403);
        }

        $images = $radiologyRequest
            ->images()
            ->with('uploader')
            ->latest()
            ->get();

        return RadiologyImageResource::collection($images);
    }

public function store(
        Request $request,
        RadiologyRequest $radiologyRequest
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        if (!$this->canUpload($request, $radiologyRequest)) {
            return response()->json([
                'message' => 'You are not authorized to upload files to this radiology request.',
            ], 403);
        }

if ($radiologyRequest->status === 'completed') {
            return response()->json([
                'message' => 'Completed radiology requests cannot receive new files.',
            ], 422);
        }

        $validated = $request->validate([
            'images' => [
                'required',
                'array',
                'min:1',
                'max:20',
            ],

            'images.*' => [
                'required',
                'file',
                'mimes:jpg,jpeg,png,webp,pdf',
                'mimetypes:image/jpeg,image/png,image/webp,application/pdf',
                'max:10240',
            ],
        ]);

        $storedFiles = [];

        try {
            $images = DB::transaction(function () use (
                $validated,
                $radiologyRequest,
                $user,
                &$storedFiles
            ) {
                $createdImages = [];

                foreach ($validated['images'] as $file) {

                    $path = $file->store(
                        'radiology/' . $radiologyRequest->id,
                        'public'
                    );

                    if (!$path) {
                        throw new \RuntimeException(
                            'Failed to store radiology file.'
                        );
                    }

                    $storedFiles[] = $path;

                    $createdImages[] = RadiologyImage::create([
                        'radiology_request_id' => $radiologyRequest->id,
                        'file_path' => $path,
                        'file_type' => $file->getMimeType(),
                        'uploaded_by' => $user->id,
                    ]);
                }

                return $createdImages;
            });

            foreach ($images as $image) {
                $image->load('uploader');
            }

            return response()->json([
                'message' => 'Radiology files uploaded successfully.',
                'data' => RadiologyImageResource::collection($images),
            ], 201);

        } catch (Throwable $e) {

            foreach ($storedFiles as $path) {
                Storage::disk('public')->delete($path);
            }

            report($e);

            return response()->json([
                'message' => 'Unable to upload radiology files.',
            ], 500);
        }
    }

public function destroy(
        Request $request,
        RadiologyImage $radiologyImage
    ) {
        $user = $request->user();

        if (!$user || !$user->role) {
            return response()->json([
                'message' => 'Unauthorized.',
            ], 401);
        }

        $role = $user->role->slug;

if (!in_array($role, [
            'super-admin',
            'admin',
            'manager',
        ], true)) {
            return response()->json([
                'message' => 'You are not authorized to delete radiology files.',
            ], 403);
        }

        $path = $radiologyImage->file_path;

        try {

            DB::transaction(function () use ($radiologyImage) {
                $radiologyImage->delete();
            });

            if ($path) {
                Storage::disk('public')->delete($path);
            }

            return response()->json([
                'message' => 'Radiology file deleted successfully.',
            ]);

        } catch (Throwable $e) {

            report($e);

            return response()->json([
                'message' => 'Unable to delete radiology file.',
            ], 500);
        }
    }

private function canAccessRequest(
        Request $request,
        RadiologyRequest $radiologyRequest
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
                && (int) $radiologyRequest->doctor_id ===
                    (int) $user->doctor->id;
        }

if ($role === 'radiology_technician') {
            return (int) $radiologyRequest->technician_id ===
                (int) $user->id;
        }

if ($role === 'radiologist') {
            return (int) $radiologyRequest->radiologist_id ===
                (int) $user->id;
        }

        return false;
    }

private function canUpload(
        Request $request,
        RadiologyRequest $radiologyRequest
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
                && (int) $radiologyRequest->doctor_id ===
                    (int) $user->doctor->id;
        }

if ($role === 'radiology_technician') {
            return (int) $radiologyRequest->technician_id ===
                (int) $user->id;
        }

if ($role === 'radiologist') {
            return (int) $radiologyRequest->radiologist_id ===
                (int) $user->id;
        }

        return false;
    }
}
