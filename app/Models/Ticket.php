<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Ticket extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'ticket_number',
        'user_id',
        'assigned_to',
        'subject',
        'category',
        'priority',
        'status',
        'last_reply_at',
        'first_response_at',
        'first_responded_by',
        'resolved_at',
        'closed_at',
        'reopened_count',
        'auto_closed',
        'closed_reason',
        'requester_rating',
        'requester_helpful',
        'requester_feedback',
        'rated_at',
    ];

    protected $casts = [
        'last_reply_at' => 'datetime',
        'first_response_at' => 'datetime',
        'resolved_at' => 'datetime',
        'closed_at' => 'datetime',
        'reopened_count' => 'integer',
        'auto_closed' => 'boolean',
        'requester_rating' => 'integer',
        'requester_helpful' => 'boolean',
        'rated_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($ticket) {
            if (empty($ticket->ticket_number)) {
                $latest = static::withTrashed()
                    ->orderByRaw('CAST(SUBSTRING(ticket_number, 5) AS UNSIGNED) DESC')
                    ->first();

                if ($latest && preg_match('/TCK-(\d+)/', $latest->ticket_number, $matches)) {
                    $nextNumber = intval($matches[1]) + 1;
                } else {
                    $nextNumber = 1;
                }

                $ticket->ticket_number = 'TCK-'.str_pad((string) $nextNumber, 6, '0', STR_PAD_LEFT);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function firstResponder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'first_responded_by');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(TicketMessage::class)->oldest();
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(TicketAttachment::class);
    }

    public function scopeForUser(Builder $query, User $user): Builder
    {
        return $query->where('user_id', $user->id);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereIn('status', ['open', 'in_progress']);
    }

    public function scopeClosedOrResolved(Builder $query): Builder
    {
        return $query->whereIn('status', ['resolved', 'closed']);
    }
}
