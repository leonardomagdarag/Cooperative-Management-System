<?php

namespace App\Services;

use App\Models\SystemSetting;
use App\Models\Ticket;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class TicketAutoCloseService
{
    public function __construct(
        protected NotificationService $notificationService,
        protected AuditLogService $auditLogService,
    ) {}

    /**
     * Close assigned tickets waiting on a requester reply beyond the configured inactivity threshold.
     *
     * Safeguards:
     * - Never closes unassigned tickets (`assigned_to IS NULL`).
     * - Never closes tickets with no public officer reply (internal notes do not qualify).
     * - Never closes tickets where the requester sent the latest public message.
     *
     * @return array{enabled: bool, hours: int, checked: int, closed: int, ticket_numbers: array<int, string>}
     */
    public function run(bool $dryRun = false): array
    {
        $enabled = (bool) SystemSetting::get('ticket_auto_close_enabled', true);
        $hours = max(1, (int) SystemSetting::get('ticket_auto_close_hours', 24));

        if (! $enabled) {
            return [
                'enabled' => false,
                'hours' => $hours,
                'checked' => 0,
                'closed' => 0,
                'ticket_numbers' => [],
            ];
        }

        $cutoff = now()->subHours($hours);
        $checked = 0;
        $closedNumbers = [];

        Ticket::query()
            ->whereIn('status', ['open', 'in_progress', 'resolved'])
            ->whereNotNull('assigned_to')
            ->with([
                'user',
                'messages' => fn ($q) => $q->where('is_internal_note', false)->oldest(),
                'messages.user.roles',
            ])
            ->chunkById(100, function ($tickets) use ($cutoff, $dryRun, $hours, &$checked, &$closedNumbers) {
                foreach ($tickets as $ticket) {
                    $checked++;

                    if (! $this->isEligible($ticket, $cutoff)) {
                        continue;
                    }

                    if ($dryRun) {
                        $closedNumbers[] = $ticket->ticket_number;

                        continue;
                    }

                    $closedTicket = DB::transaction(function () use ($ticket, $cutoff) {
                        $locked = Ticket::query()
                            ->whereKey($ticket->id)
                            ->lockForUpdate()
                            ->with([
                                'user',
                                'messages' => fn ($q) => $q->where('is_internal_note', false)->oldest(),
                                'messages.user.roles',
                            ])
                            ->first();

                        if (! $locked || ! $this->isEligible($locked, $cutoff)) {
                            return null;
                        }

                        $locked->forceFill([
                            'status' => 'closed',
                            'closed_at' => now(),
                            'auto_closed' => true,
                            'closed_reason' => 'auto_inactivity',
                        ])->save();

                        return $locked;
                    });

                    if (! $closedTicket) {
                        continue;
                    }

                    $closedNumbers[] = $closedTicket->ticket_number;

                    try {
                        $this->notificationService->notifyTicketAutoClosed($closedTicket, $hours);
                    } catch (\Throwable $e) {
                        // Do not abort remaining auto-closes if notification delivery fails.
                    }

                    $this->auditLogService->log(
                        'ticket.auto_closed',
                        "Ticket {$closedTicket->ticket_number} automatically closed after {$hours}h of inactivity.",
                        'ticket',
                        $closedTicket,
                        null,
                        ['hours_threshold' => $hours, 'closed_reason' => 'auto_inactivity']
                    );
                }
            });

        return [
            'enabled' => true,
            'hours' => $hours,
            'checked' => $checked,
            'closed' => count($closedNumbers),
            'ticket_numbers' => $closedNumbers,
        ];
    }

    public function isEligible(Ticket $ticket, CarbonInterface $cutoff): bool
    {
        if (! in_array($ticket->status, ['open', 'in_progress', 'resolved'], true)) {
            return false;
        }

        if ($ticket->assigned_to === null) {
            return false;
        }

        $publicMessages = $ticket->messages
            ->where('is_internal_note', false)
            ->sortBy('created_at')
            ->values();

        if ($publicMessages->isEmpty()) {
            return false;
        }

        $hasOfficerReply = $publicMessages->contains(function ($message) use ($ticket) {
            return (int) $message->user_id !== (int) $ticket->user_id
                && $message->user
                && $message->user->isSupportStaff();
        });

        if (! $hasOfficerReply) {
            return false;
        }

        $latestPublic = $publicMessages->last();
        if (! $latestPublic || ! $latestPublic->created_at) {
            return false;
        }

        $isLatestFromStaff = (int) $latestPublic->user_id !== (int) $ticket->user_id
            && $latestPublic->user
            && $latestPublic->user->isSupportStaff();

        if (! $isLatestFromStaff) {
            return false;
        }

        return $latestPublic->created_at->lessThanOrEqualTo($cutoff);
    }
}
