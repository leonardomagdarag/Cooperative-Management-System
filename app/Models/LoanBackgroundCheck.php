<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LoanBackgroundCheck extends Model
{
    use HasFactory;

    protected $fillable = [
        'loan_id',
        'conducted_by',
        'checklist',
        'interview_conducted',
        'interview_date',
        'interview_notes',
        'residence_verified_at',
        'recommendation',
        'conditions',
        'summary_notes',
        'completed_at',
        'locked_at',
    ];

    protected function casts(): array
    {
        return [
            'checklist' => 'array',
            'interview_conducted' => 'boolean',
            'interview_date' => 'datetime',
            'residence_verified_at' => 'datetime',
            'completed_at' => 'datetime',
            'locked_at' => 'datetime',
        ];
    }

    public function loan(): BelongsTo
    {
        return $this->belongsTo(Loan::class);
    }

    public function conductedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'conducted_by');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(LoanBackgroundCheckDocument::class)->latest('created_at');
    }

    public function isLocked(): bool
    {
        return $this->locked_at !== null;
    }
}
