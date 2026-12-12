<?php

use App\Models\Ticket;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->timestamp('first_response_at')->nullable()->after('last_reply_at');
            $table->foreignId('first_responded_by')->nullable()->after('first_response_at')->constrained('users')->nullOnDelete();
            $table->unsignedInteger('reopened_count')->default(0)->after('closed_at');
            $table->boolean('auto_closed')->default(false)->after('reopened_count');
            $table->string('closed_reason', 100)->nullable()->after('auto_closed');
            $table->unsignedTinyInteger('requester_rating')->nullable()->after('closed_reason');
            $table->boolean('requester_helpful')->nullable()->after('requester_rating');
            $table->string('requester_feedback', 1000)->nullable()->after('requester_helpful');
            $table->timestamp('rated_at')->nullable()->after('requester_feedback');

            $table->index(['status', 'assigned_to', 'last_reply_at'], 'tickets_auto_close_idx');
        });

        // Backfill first_response_at / first_responded_by from existing public staff replies.
        Ticket::withTrashed()
            ->with(['messages' => fn ($q) => $q->where('is_internal_note', false)->oldest(), 'messages.user.roles'])
            ->chunkById(100, function ($tickets) {
                foreach ($tickets as $ticket) {
                    $firstStaffReply = $ticket->messages->first(function ($message) use ($ticket) {
                        return (int) $message->user_id !== (int) $ticket->user_id
                            && $message->user
                            && $message->user->isSupportStaff();
                    });

                    if ($firstStaffReply) {
                        $ticket->forceFill([
                            'first_response_at' => $firstStaffReply->created_at,
                            'first_responded_by' => $firstStaffReply->user_id,
                        ])->saveQuietly();
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropIndex('tickets_auto_close_idx');
            $table->dropConstrainedForeignId('first_responded_by');
            $table->dropColumn([
                'first_response_at',
                'reopened_count',
                'auto_closed',
                'closed_reason',
                'requester_rating',
                'requester_helpful',
                'requester_feedback',
                'rated_at',
            ]);
        });
    }
};
