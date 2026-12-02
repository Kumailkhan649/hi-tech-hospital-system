<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\HospitalSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class HospitalLogoController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'logo' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:20480',
            ],
        ]);

$settings = HospitalSetting::first();

if (!$settings) {
            return response()->json([
                'message' => 'Save hospital information before uploading a logo.',
            ], 422);
        }

$oldLogo = $settings->logo;
        $newPath = null;

try {
            $newPath = $request->file('logo')->store(
                'hospital-logos',
                'public'
            );

if (!$newPath) {
                throw new \RuntimeException(
                    'Could not store the uploaded logo.'
                );
            }

$settings->update([
                'logo' => $newPath,
            ]);
        } catch (\Throwable $exception) {
            if ($newPath) {
                Storage::disk('public')->delete($newPath);
            }

throw $exception;
        }

if (
            $oldLogo &&
            $oldLogo !== $newPath &&
            str_starts_with($oldLogo, 'hospital-logos/')
        ) {
            Storage::disk('public')->delete($oldLogo);
        }

return response()->json([
            'message' => 'Hospital logo uploaded successfully.',
            'logo' => $newPath,
            'logo_url' => asset('storage/' . $newPath),
            'updated_at' => $settings->fresh()->updated_at,
        ]);
    }
}
