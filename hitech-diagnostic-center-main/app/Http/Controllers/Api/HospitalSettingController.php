<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\HospitalSettingResource;
use App\Models\HospitalSetting;
use Illuminate\Http\Request;

class HospitalSettingController extends Controller
{
    public function show()
    {
        $settings = HospitalSetting::first();

        if (!$settings) {
            return response()->json([
                'settings' => null,
                'message' => 'Hospital settings not configured',
            ]);
        }

        return new HospitalSettingResource($settings);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'hospital_name' => [
                'required',
                'string',
                'max:255',
            ],

            'address' => [
                'nullable',
                'string',
            ],

            'city' => [
                'nullable',
                'string',
                'max:255',
            ],

            'province' => [
                'nullable',
                'string',
                'max:255',
            ],

            'country' => [
                'nullable',
                'string',
                'max:255',
            ],

            'postal_code' => [
                'nullable',
                'string',
                'max:30',
            ],

            'website' => [
                'nullable',
                'url:http,https',
                'max:255',
            ],

            'phone' => [
                'nullable',
                'string',
                'max:20',
            ],

            'email' => [
                'nullable',
                'email',
                'max:255',
            ],

            'logo' => [
                'nullable',
                'string',
                'max:1000',
            ],

            'currency' => [
                'nullable',
                'string',
                'max:10',
            ],

            'timezone' => [
                'nullable',
                'timezone',
                'max:100',
            ],

            'receipt_footer_text' => [
                'nullable',
                'string',
            ],
        ]);

        $settings = HospitalSetting::first();

        if ($settings) {
            $settings->update($data);
        } else {
            $settings = HospitalSetting::create($data);
        }

        return new HospitalSettingResource($settings->refresh());
    }
}
