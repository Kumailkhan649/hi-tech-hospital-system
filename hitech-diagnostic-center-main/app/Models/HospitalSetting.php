<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class HospitalSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'hospital_name',
        'address',
        'city',
        'province',
        'country',
        'postal_code',
        'website',
        'phone',
        'email',
        'logo',
        'currency',
        'timezone',
        'receipt_footer_text',
    ];
}
