<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoanBackgroundCheckDocument extends Model
{
    use HasFactory;

    protected $fillable = [
        'loan_background_check_id',
        'loan_id',
        'checklist_item_key',
        'caption',
        'original_name',
        'storage_path',
        'mime_type',
        'file_size',
        'uploaded_by',
    ];

    public function backgroundCheck(): BelongsTo
    {
        return $this->belongsTo(LoanBackgroundCheck::class, 'loan_background_check_id');
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
