<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'=>$this->id,
            'name'=>$this->name,
            'email'=>$this->email,
            'phone'=>$this->phone,
            'status'=>$this->status,
            'last_login_at'=>$this->last_login_at,

'role'=>$this->whenLoaded('role'),

'department'=>$this->whenLoaded('department'),

'created_at'=>$this->created_at,
        ];
    }
}