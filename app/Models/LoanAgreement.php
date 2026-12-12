<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanAgreement extends Model
{
    use HasFactory;

    protected $fillable = [
        'agreement_number',
        'loan_id',
        'loan_product_id',
        'template_snapshot',
        'data_snapshot',
        'generated_by',
        'generated_at',
    ];

    protected $casts = [
        'template_snapshot' => 'array',
        'data_snapshot' => 'array',
        'generated_at' => 'datetime',
    ];

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function loanProduct(): BelongsTo
    {
        return $this->belongsTo(LoanProduct::class);
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }
}
