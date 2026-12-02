<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class Invoice extends Model
{
    use HasFactory;

    protected $fillable = [
        'invoice_number',
        'patient_id',
        // HITECH_STEP32_SAFE_WALKIN_SALES_V1
        'walk_in_customer_name',
        'walk_in_customer_phone',
        // HITECH_STEP38_EXTERNAL_RX_WALKIN
        'walk_in_sale_mode',
        'walk_in_prescriber_name',
        'walk_in_prescription_reference',
        'walk_in_prescription_date',
        'walk_in_prescription_verified_by',
        'walk_in_prescription_verified_at',
        // HITECH_STEP35_REAL_WALKIN_CHECKOUT
        'walk_in_checkout_token',
        'walk_in_request_hash',
        'total_amount',
        'discount_amount',
        'paid_amount',
        'status',
        'notes',
        'created_by',
    ];

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($invoice) {
            if (empty($invoice->invoice_number)) {
                $invoice->invoice_number = self::generateInvoiceNumber();
            }
        });
    }

public static function generateInvoiceNumber(): string
    {
        $updated = DB::update(
            'UPDATE invoice_number_counters
             SET last_number = LAST_INSERT_ID(last_number + 1)
             WHERE name = ?',
            ['invoice']
        );

        if ($updated !== 1) {
            throw new RuntimeException(
                'Invoice number counter is not initialized.'
            );
        }

        $result = DB::selectOne(
            'SELECT LAST_INSERT_ID() AS next_number'
        );

        $nextNumber = (int) ($result->next_number ?? 0);

        if ($nextNumber <= 0) {
            throw new RuntimeException(
                'Unable to generate invoice number.'
            );
        }

        return 'INV-' . str_pad(
            (string) $nextNumber,
            6,
            '0',
            STR_PAD_LEFT
        );
    }

    public function patient()
    {
        return $this->belongsTo(Patient::class);
    }

    public function items()
    {
        return $this->hasMany(InvoiceItem::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function createdBy()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

public function recalculate(): void
    {
        $totalCents = (int) round(
            (float) $this->total_amount * 100
        );

        $discountCents = (int) round(
            (float) $this->discount_amount * 100
        );

        $paidCents = (int) round(
            (float) $this->payments()
                ->where('is_refunded', false)
                ->sum('amount') * 100
        );

        $netCents = max(
            0,
            $totalCents - $discountCents
        );

        $hasFreeSettlement = $this->payments()
            ->where('is_refunded', false)
            ->where('payment_method', 'free')
            ->exists();

        $this->paid_amount = $paidCents / 100;

        if ($netCents === 0) {
            $this->status = 'free';
        } elseif ($paidCents <= 0) {
            $this->status = 'unpaid';
        } elseif ($paidCents < $netCents) {
            $this->status = 'partial';
        } elseif ($hasFreeSettlement) {
            $this->status = 'free';
        } else {
            $this->status = 'paid';
        }

        $this->save();
    }
}
