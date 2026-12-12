<?php

namespace App\Services;

use App\Models\Ticket;
use App\Models\User;

class TicketAnalyticsService
{
    /**
     * Build queue-wide SLA metrics, priority breakdown, and per-officer performance statistics.
     *
     * @param  array{from?: string|null, to?: string|null, priority?: string|null, category?: string|null}  $filters
     */
    public function build(array $filters = []): array
    {
        $query = Ticket::query();

        if (! empty($filters['from'])) {
            $query->whereDate('created_at', '>=', $filters['from']);
        }
        if (! empty($filters['to'])) {
            $query->whereDate('created_at', '<=', $filters['to']);
        }
        if (! empty($filters['priority'])) {
            $query->where('priority', $filters['priority']);
        }
        if (! empty($filters['category'])) {
            $query->where('category', $filters['category']);
        }

        $tickets = $query->with([
            'assignee.personalData',
            'assignee.roles',
            'firstResponder.personalData',
            'firstResponder.roles',
            'messages' => fn ($q) => $q->where('is_internal_note', false)->oldest(),
            'messages.user.roles',
        ])->get();

        $total = $tickets->count();
        $open = 0;
        $inProgress = 0;
        $resolved = 0;
        $closed = 0;
        $unassignedActive = 0;
        $awaitingFirstResponse = 0;
        $autoClosed = 0;
        $reopenedTickets = 0;
        $firstResponseMinutes = [];
        $resolutionMinutes = [];
        $ratings = [];
        $helpfulVotes = 0;

        $officerStats = [];

        $seedOfficer = function (User $u) use (&$officerStats): void {
            if (isset($officerStats[$u->id])) {
                return;
            }
            $officerStats[$u->id] = [
                'officer_id' => $u->id,
                'name' => $u->name ?: $u->email,
                'email' => $u->email,
                'role' => $u->primary_role,
                'assigned_total' => 0,
                'active_assigned' => 0,
                'resolved_count' => 0,
                'manual_closed_count' => 0,
                'auto_closed_count' => 0,
                'responded_count' => 0,
                'unanswered_assigned_count' => 0,
                'public_replies_sent' => 0,
                'reopened_count' => 0,
                'first_response_minutes' => [],
                'resolution_minutes' => [],
                'ratings' => [],
                'helpful_votes' => 0,
            ];
        };

        $supportOfficers = User::role(['admin', 'chairman', 'manager', 'accountant'])
            ->with(['personalData', 'roles'])
            ->get();

        foreach ($supportOfficers as $officer) {
            $seedOfficer($officer);
        }

        $priorityBuckets = [];
        foreach (['urgent', 'high', 'medium', 'low'] as $priority) {
            $priorityBuckets[$priority] = [
                'priority' => $priority,
                'total' => 0,
                'active' => 0,
                'first_response_minutes' => [],
                'resolution_minutes' => [],
            ];
        }

        foreach ($tickets as $ticket) {
            $isActive = in_array($ticket->status, ['open', 'in_progress'], true);

            match ($ticket->status) {
                'open' => $open++,
                'in_progress' => $inProgress++,
                'resolved' => $resolved++,
                'closed' => $closed++,
                default => null,
            };

            if ($isActive && $ticket->assigned_to === null) {
                $unassignedActive++;
            }
            if ($isActive && $ticket->first_response_at === null) {
                $awaitingFirstResponse++;
            }
            if ($ticket->status === 'closed' && $ticket->auto_closed) {
                $autoClosed++;
            }
            if ((int) $ticket->reopened_count > 0) {
                $reopenedTickets++;
            }

            $ticketFirstRespMins = null;
            if ($ticket->first_response_at !== null && $ticket->created_at !== null) {
                $ticketFirstRespMins = max(0, $ticket->created_at->diffInSeconds($ticket->first_response_at, false) / 60);
                $firstResponseMinutes[] = $ticketFirstRespMins;
            }

            $ticketResolutionMins = null;
            if ($ticket->resolved_at !== null && $ticket->created_at !== null) {
                $ticketResolutionMins = max(0, $ticket->created_at->diffInSeconds($ticket->resolved_at, false) / 60);
                $resolutionMinutes[] = $ticketResolutionMins;
            }

            if ($ticket->requester_rating !== null) {
                $ratings[] = (int) $ticket->requester_rating;
                if ($ticket->requester_helpful === true) {
                    $helpfulVotes++;
                }
            }

            if (isset($priorityBuckets[$ticket->priority])) {
                $priorityBuckets[$ticket->priority]['total']++;
                if ($isActive) {
                    $priorityBuckets[$ticket->priority]['active']++;
                }
                if ($ticketFirstRespMins !== null) {
                    $priorityBuckets[$ticket->priority]['first_response_minutes'][] = $ticketFirstRespMins;
                }
                if ($ticketResolutionMins !== null) {
                    $priorityBuckets[$ticket->priority]['resolution_minutes'][] = $ticketResolutionMins;
                }
            }

            $publicStaffReplies = $ticket->messages->filter(function ($message) use ($ticket) {
                return ! $message->is_internal_note
                    && (int) $message->user_id !== (int) $ticket->user_id
                    && $message->user
                    && $message->user->isSupportStaff();
            });

            $replierIds = [];
            foreach ($publicStaffReplies as $reply) {
                $seedOfficer($reply->user);
                $officerStats[$reply->user_id]['public_replies_sent']++;
                $replierIds[(int) $reply->user_id] = true;
            }

            if ($ticket->first_responded_by && $ticket->firstResponder) {
                $seedOfficer($ticket->firstResponder);
            }

            if ($ticket->assigned_to && $ticket->assignee) {
                $seedOfficer($ticket->assignee);
                $oid = (int) $ticket->assigned_to;

                $officerStats[$oid]['assigned_total']++;
                if ($isActive) {
                    $officerStats[$oid]['active_assigned']++;
                }
                if ($ticket->status === 'resolved' || $ticket->resolved_at !== null) {
                    $officerStats[$oid]['resolved_count']++;
                }
                if ($ticket->status === 'closed') {
                    if ($ticket->auto_closed) {
                        $officerStats[$oid]['auto_closed_count']++;
                    } else {
                        $officerStats[$oid]['manual_closed_count']++;
                    }
                }
                if ((int) $ticket->reopened_count > 0) {
                    $officerStats[$oid]['reopened_count'] += (int) $ticket->reopened_count;
                }

                if (isset($replierIds[$oid])) {
                    $officerStats[$oid]['responded_count']++;
                } elseif ($isActive) {
                    $officerStats[$oid]['unanswered_assigned_count']++;
                }

                if ($ticketResolutionMins !== null) {
                    $officerStats[$oid]['resolution_minutes'][] = $ticketResolutionMins;
                }

                if ($ticket->requester_rating !== null) {
                    $officerStats[$oid]['ratings'][] = (int) $ticket->requester_rating;
                    if ($ticket->requester_helpful === true) {
                        $officerStats[$oid]['helpful_votes']++;
                    }
                }
            }

            if ($ticketFirstRespMins !== null) {
                $respOwnerId = $ticket->first_responded_by ?? $ticket->assigned_to;
                if ($respOwnerId && isset($officerStats[(int) $respOwnerId])) {
                    $officerStats[(int) $respOwnerId]['first_response_minutes'][] = $ticketFirstRespMins;
                }
            }
        }

        $avg = static fn (array $values, int $precision = 1): ?float => count($values) > 0
            ? round(array_sum($values) / count($values), $precision)
            : null;

        $officers = collect(array_values($officerStats))
            ->map(function (array $row) use ($avg) {
                $assigned = $row['assigned_total'];
                $rated = count($row['ratings']);

                return [
                    'officer_id' => $row['officer_id'],
                    'name' => $row['name'],
                    'email' => $row['email'],
                    'role' => $row['role'],
                    'assigned_total' => $assigned,
                    'active_assigned' => $row['active_assigned'],
                    'resolved_count' => $row['resolved_count'],
                    'manual_closed_count' => $row['manual_closed_count'],
                    'auto_closed_count' => $row['auto_closed_count'],
                    'responded_count' => $row['responded_count'],
                    'unanswered_assigned_count' => $row['unanswered_assigned_count'],
                    'public_replies_sent' => $row['public_replies_sent'],
                    'reopened_count' => $row['reopened_count'],
                    'response_rate' => $assigned > 0 ? round(($row['responded_count'] / $assigned) * 100, 1) : null,
                    'resolution_rate' => $assigned > 0 ? round(($row['resolved_count'] / $assigned) * 100, 1) : null,
                    'avg_first_response_minutes' => $avg($row['first_response_minutes']),
                    'avg_resolution_minutes' => $avg($row['resolution_minutes']),
                    'rated_count' => $rated,
                    'avg_rating' => $avg($row['ratings'], 2),
                    'helpful_rate' => $rated > 0 ? round(($row['helpful_votes'] / $rated) * 100, 1) : null,
                ];
            })
            ->sortBy([
                ['assigned_total', 'desc'],
                ['unanswered_assigned_count', 'desc'],
                ['public_replies_sent', 'desc'],
                ['name', 'asc'],
            ])
            ->values()
            ->all();

        $byPriority = collect($priorityBuckets)
            ->map(fn (array $bucket) => [
                'priority' => $bucket['priority'],
                'total' => $bucket['total'],
                'active' => $bucket['active'],
                'avg_first_response_minutes' => $avg($bucket['first_response_minutes']),
                'avg_resolution_minutes' => $avg($bucket['resolution_minutes']),
            ])
            ->values()
            ->all();

        $ratedCount = count($ratings);

        return [
            'summary' => [
                'total_tickets' => $total,
                'open_tickets' => $open,
                'in_progress_tickets' => $inProgress,
                'resolved_tickets' => $resolved,
                'closed_tickets' => $closed,
                'unassigned_active_tickets' => $unassignedActive,
                'awaiting_first_response_tickets' => $awaitingFirstResponse,
                'auto_closed_tickets' => $autoClosed,
                'auto_closed_rate' => $total > 0 ? round(($autoClosed / $total) * 100, 1) : 0.0,
                'reopened_tickets' => $reopenedTickets,
                'reopen_rate' => $total > 0 ? round(($reopenedTickets / $total) * 100, 1) : 0.0,
                'avg_first_response_minutes' => $avg($firstResponseMinutes),
                'avg_resolution_minutes' => $avg($resolutionMinutes),
                'rated_count' => $ratedCount,
                'avg_rating' => $avg($ratings, 2),
                'helpful_rate' => $ratedCount > 0 ? round(($helpfulVotes / $ratedCount) * 100, 1) : null,
            ],
            'officers' => $officers,
            'by_priority' => $byPriority,
        ];
    }
}
