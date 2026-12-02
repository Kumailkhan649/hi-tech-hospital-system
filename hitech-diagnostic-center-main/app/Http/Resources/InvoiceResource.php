<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InvoiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [

            'id'=>$this->id,

            'invoice_number'=>$this->invoice_number,

            'patient'=>$this->whenLoaded('patient'),

            'items'=>$this->whenLoaded('items'),

            'total_amount'=>$this->total_amount,

            'discount_amount'=>$this->discount_amount,

            'paid_amount'=>$this->paid_amount,

            'status'=>$this->status,

            'payments'=>$this->whenLoaded('payments'),

            'created_by'=>$this->whenLoaded('createdBy'),

            'created_at'=>$this->created_at,

        ];
    }
}