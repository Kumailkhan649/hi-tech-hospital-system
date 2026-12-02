<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [

            'id'=>$this->id,

            'invoice_id'=>$this->invoice_id,

            'amount'=>$this->amount,

            'payment_method'=>$this->payment_method,

            'reference_number'=>$this->reference_number,

            'notes'=>$this->notes,

            'is_refunded'=>$this->is_refunded,

            'received_by'=>$this->whenLoaded('receivedBy'),

            'created_at'=>$this->created_at,

        ];
    }
}