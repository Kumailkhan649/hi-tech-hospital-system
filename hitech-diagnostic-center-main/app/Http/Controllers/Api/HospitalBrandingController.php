<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\HospitalSetting;
use Illuminate\Http\JsonResponse;

class HospitalBrandingController extends Controller
{
    public function show(): JsonResponse
    {
        $settings = HospitalSetting::query()->first();

$logo = trim((string) ($settings?->logo ?? ''));
        $logoUrl = null;

if ($logo !== '') {
            if (str_starts_with($logo, 'hospital-logos/')) {
                $logoUrl = asset('storage/' . $logo);
            } elseif (
                preg_match('/^https?:\/\//i', $logo) &&
                filter_var($logo, FILTER_VALIDATE_URL)
            ) {
                $logoUrl = $logo;
            } else {
                foreach ([
                    '/storage/',
                    'storage/',
                    '/images/',
                    'images/',
                    '/uploads/',
                    'uploads/',
                ] as $prefix) {
                    if (str_starts_with($logo, $prefix)) {
                        $logoUrl = asset(ltrim($logo, '/'));
                        break;
                    }
                }
            }
        }

return response()->json([
            'data' => [
                'hospital_name' => $settings?->hospital_name
                    ?: 'Hi Tech Diagnostic Centre',

'logo_url' => $logoUrl,

'address' => $settings?->address,
                'phone' => $settings?->phone,
                'email' => $settings?->email,

'website' => $settings?->website,
                'currency' => $settings?->currency ?: 'PKR',

'receipt_footer_text' =>
                    $settings?->receipt_footer_text,
            ],
        ]);
    }
}