<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Doctor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

/** HITECH_DOCTOR_PHOTO_V1: doctor profile photos, stored privately. */
class DoctorPhotoController extends Controller
{
    private function authorizeChange(Request $request, Doctor $doctor): void
    {
        $actor = $request->user();
        $slug = $actor?->role?->slug;
        $admin = in_array($slug, ['super-admin', 'admin', 'manager'], true);
        $owner = $slug === 'doctor' && (int) $actor->id === (int) $doctor->user_id;
        abort_unless($admin || $owner, 403, 'You cannot change this doctor photo.');
    }

    private function managedPath(?string $value): ?string
    {
        if (!$value || !preg_match('~^doctor-photos/[a-zA-Z0-9._-]+\\.(jpg|jpeg|png|webp)$~i', $value)) {
            return null;
        }
        return $value;
    }

    public function show(Request $request, Doctor $doctor)
    {
        // These portraits are visible to authenticated active hospital staff only.
        $path = $this->managedPath($doctor->user?->profile_picture);
        abort_unless($path && Storage::disk('local')->exists($path), 404);
        // HITECH_PHOTO_PENCIL_CANVAS_V3: JSON transport avoids broken binary-image streams.
        if ($request->query('format') === 'data') {
            $bytes = Storage::disk('local')->get($path);
            abort_unless(is_string($bytes) && strlen($bytes) > 0 && strlen($bytes) <= 6 * 1024 * 1024, 422,
                'Doctor photo could not be read.');
            $details = @getimagesizefromstring($bytes);
            $mime = $details['mime'] ?? '';
            abort_unless(in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true), 422,
                'Doctor photo is not a readable image.');
            return response()->json([
                'data_url' => 'data:' . $mime . ';base64,' . base64_encode($bytes),
                'sha256' => hash('sha256', $bytes),
            ], 200, ['Cache-Control' => 'private, no-store']);
        }
        return response()->file(Storage::disk('local')->path($path), [
            'Content-Type' => Storage::disk('local')->mimeType($path) ?: 'image/jpeg',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function store(Request $request, Doctor $doctor)
    {
        $this->authorizeChange($request, $doctor);
        $validator = Validator::make($request->all(), [
            'photo' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:5120'],
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => 'Invalid photo.', 'errors' => $validator->errors()], 422);
        }

        $user = $doctor->user;
        abort_unless($user, 404, 'Doctor account not found.');
        $newPath = $request->file('photo')->store('doctor-photos', 'local');
        abort_unless($newPath, 500, 'Unable to store doctor photo.');
        $oldPath = $this->managedPath($user->profile_picture);

        try {
            $user->profile_picture = $newPath;
            $user->save();
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($newPath);
            throw $e;
        }

        if ($oldPath && $oldPath !== $newPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return response()->json([
            'message' => 'Doctor photo updated.',
            'doctor' => $doctor->fresh()->load('user:id,name,email,phone,profile_picture,status'),
        ]);
    }

    public function destroy(Request $request, Doctor $doctor)
    {
        $this->authorizeChange($request, $doctor);
        $user = $doctor->user;
        abort_unless($user, 404, 'Doctor account not found.');
        $oldPath = $this->managedPath($user->profile_picture);
        $user->profile_picture = null;
        $user->save();
        if ($oldPath) Storage::disk('local')->delete($oldPath);
        return response()->json([
            'message' => 'Doctor photo removed.',
            'doctor' => $doctor->fresh()->load('user:id,name,email,phone,profile_picture,status'),
        ]);
    }
}
