<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class HospitalSettingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,

'hospital_name' => $this->hospital_name,
            'address' => $this->address,
            'city' => $this->city,
            'province' => $this->province,
            'country' => $this->country,
            'postal_code' => $this->postal_code,
            'website' => $this->website,

'phone' => $this->phone,
            'email' => $this->email,

'logo' => $this->logo,
            'logo_url' => $this->resolveLogoUrl(),

'currency' => $this->currency,
            'timezone' => $this->timezone,
            'receipt_footer_text' => $this->receipt_footer_text,

'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }

private function resolveLogoUrl(): ?string
    {
        $logo = trim((string) ($this->logo ?? ''));

        if ($logo === '') {
            return null;
        }

if (str_starts_with($logo, 'hospital-logos/')) {
            return asset('storage/' . $logo);
        }

if (
            preg_match('/^https?:\/\//i', $logo) &&
            filter_var($logo, FILTER_VALIDATE_URL)
        ) {
            return $logo;
        }

$publicPaths = [
            '/storage/',
            'storage/',
            '/images/',
            'images/',
            '/uploads/',
            'uploads/',
        ];

        foreach ($publicPaths as $prefix) {
            if (str_starts_with($logo, $prefix)) {
                return asset(ltrim($logo, '/'));
            }
        }

return null;
    }
}
