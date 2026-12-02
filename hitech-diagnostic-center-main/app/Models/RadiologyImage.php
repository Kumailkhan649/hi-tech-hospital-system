<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RadiologyImage extends Model
{
    use HasFactory;

protected $fillable = [
        'radiology_request_id',
        'file_path',
        'file_type',
        'uploaded_by',
    ];

public function request()
    {
        return $this->belongsTo(
            RadiologyRequest::class,
            'radiology_request_id'
        );
    }

public function uploader()
    {
        return $this->belongsTo(
            User::class,
            'uploaded_by'
        );
    }
}