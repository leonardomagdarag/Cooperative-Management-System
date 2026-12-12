<?php

use App\Models\Notification;
use App\Models\SystemSetting;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Models\User;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\SystemSettingSeeder;

beforeEach(function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(SystemSettingSeeder::class);

    $this->admin = User::factory()->create(['role' => 'admin', 'email_verified_at' => now()]);
    $this->admin->assignRole('admin');

    $this->manager = User::factory()->create(['role' => 'manager', 'email_verified_at' => now()]);
    $this->manager->assignRole('manager');

    $this->chairman = User::factory()->create(['role' => 'chairman', 'email_verified_at' => now()]);
    $this->chairman->assignRole('chairman');

    $this->accountant = User::factory()->create(['role' => 'accountant', 'email_verified_at' => now()]);
    $this->accountant->assignRole('accountant');

    $this->member = User::factory()->create(['role' => 'member', 'email_verified_at' => now()]);
    $this->member->assignRole('member');
});

test('only authorized analytics roles can access ticket analytics', function () {
    $this->actingAs($this->admin)->getJson('/api/tickets/analytics')->assertOk();
    $this->actingAs($this->manager)->getJson('/api/tickets/analytics')->assertOk();
    $this->actingAs($this->chairman)->getJson('/api/tickets/analytics')->assertOk();

    $this->actingAs($this->accountant)->getJson('/api/tickets/analytics')->assertForbidden();
    $this->actingAs($this->member)->getJson('/api/tickets/analytics')->assertForbidden();
});

test('first response timestamp ignores internal notes and captures first public staff reply', function () {
    $ticket = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->accountant->id,
        'subject' => 'Passbook update question',
        'category' => 'savings_deposits',
        'priority' => 'medium',
        'status' => 'open',
    ]);

    // Internal note does not count as first public response
    $this->actingAs($this->accountant)
        ->postJson("/api/tickets/{$ticket->id}/messages", [
            'message' => 'Internal check before replying.',
            'is_internal_note' => true,
        ])
        ->assertCreated();

    expect($ticket->fresh()->first_response_at)->toBeNull()
        ->and($ticket->fresh()->first_responded_by)->toBeNull();

    // Requester follow-up does not count as staff response
    $this->actingAs($this->member)
        ->postJson("/api/tickets/{$ticket->id}/messages", [
            'message' => 'Any update on this?',
        ])
        ->assertCreated();

    expect($ticket->fresh()->first_response_at)->toBeNull();

    // First public staff reply sets first_response_at and first_responded_by
    $this->actingAs($this->accountant)
        ->postJson("/api/tickets/{$ticket->id}/messages", [
            'message' => 'We checked your passbook and updated your record.',
        ])
        ->assertCreated();

    $fresh = $ticket->fresh();
    expect($fresh->first_response_at)->not->toBeNull()
        ->and($fresh->first_responded_by)->toBe($this->accountant->id);

    $capturedAt = $fresh->first_response_at->toISOString();

    // Second staff reply does not overwrite first_response_at
    $this->travel(10)->minutes();
    $this->actingAs($this->manager)
        ->postJson("/api/tickets/{$ticket->id}/messages", [
            'message' => 'Additional confirmation from manager.',
        ])
        ->assertCreated();

    expect($ticket->fresh()->first_response_at->toISOString())->toBe($capturedAt)
        ->and($ticket->fresh()->first_responded_by)->toBe($this->accountant->id);
});

test('analytics endpoint summarizes sla times, officer responsiveness, and requester ratings', function () {
    // Ticket 1: assigned to manager, responded in 60 min, resolved in 180 min, rated 5 stars helpful
    $t1 = new Ticket([
        'user_id' => $this->member->id,
        'assigned_to' => $this->manager->id,
        'subject' => 'Loan schedule query',
        'category' => 'loans',
        'priority' => 'high',
        'status' => 'resolved',
        'first_responded_by' => $this->manager->id,
        'requester_rating' => 5,
        'requester_helpful' => true,
        'rated_at' => now(),
    ]);
    $t1->timestamps = false;
    $t1->created_at = now()->subMinutes(200);
    $t1->updated_at = now()->subMinutes(20);
    $t1->first_response_at = now()->subMinutes(140);
    $t1->resolved_at = now()->subMinutes(20);
    $t1->save();

    TicketMessage::create([
        'ticket_id' => $t1->id,
        'user_id' => $this->manager->id,
        'message' => 'Here is your updated schedule.',
        'is_internal_note' => false,
    ]);

    // Ticket 2: assigned to accountant, still open with NO officer reply (unanswered)
    $t2 = new Ticket([
        'user_id' => $this->member->id,
        'assigned_to' => $this->accountant->id,
        'subject' => 'Deposit slip check',
        'category' => 'savings_deposits',
        'priority' => 'urgent',
        'status' => 'open',
    ]);
    $t2->timestamps = false;
    $t2->created_at = now()->subMinutes(120);
    $t2->updated_at = now()->subMinutes(120);
    $t2->save();

    // Ticket 3: unassigned open ticket
    Ticket::create([
        'user_id' => $this->member->id,
        'subject' => 'General question',
        'category' => 'other',
        'priority' => 'low',
        'status' => 'open',
    ]);

    $response = $this->actingAs($this->admin)
        ->getJson('/api/tickets/analytics')
        ->assertOk();

    $response->assertJsonPath('data.summary.total_tickets', 3)
        ->assertJsonPath('data.summary.unassigned_active_tickets', 1)
        ->assertJsonPath('data.summary.awaiting_first_response_tickets', 2)
        ->assertJsonPath('data.summary.avg_first_response_minutes', 60)
        ->assertJsonPath('data.summary.avg_resolution_minutes', 180)
        ->assertJsonPath('data.summary.rated_count', 1)
        ->assertJsonPath('data.summary.avg_rating', 5)
        ->assertJsonPath('data.summary.helpful_rate', 100);

    $officers = collect($response->json('data.officers'));
    $managerRow = $officers->firstWhere('officer_id', $this->manager->id);
    $accountantRow = $officers->firstWhere('officer_id', $this->accountant->id);

    expect($managerRow['assigned_total'])->toBe(1)
        ->and($managerRow['responded_count'])->toBe(1)
        ->and($managerRow['unanswered_assigned_count'])->toBe(0)
        ->and($managerRow['response_rate'])->toEqual(100)
        ->and($managerRow['avg_rating'])->toEqual(5);

    expect($accountantRow['assigned_total'])->toBe(1)
        ->and($accountantRow['responded_count'])->toBe(0)
        ->and($accountantRow['unanswered_assigned_count'])->toBe(1)
        ->and($accountantRow['response_rate'])->toEqual(0);
});

test('requester can submit one-time feedback only after ticket is resolved or closed', function () {
    $ticket = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->manager->id,
        'subject' => 'OTP issue',
        'category' => 'account_security',
        'priority' => 'high',
        'status' => 'open',
    ]);

    // Open ticket cannot be rated
    $this->actingAs($this->member)
        ->postJson("/api/tickets/{$ticket->id}/feedback", [
            'rating' => 5,
            'helpful' => true,
        ])
        ->assertForbidden();

    // Mark resolved
    $this->actingAs($this->manager)
        ->patchJson("/api/tickets/{$ticket->id}/status", ['status' => 'resolved'])
        ->assertOk();

    // Another user cannot submit feedback
    $this->actingAs($this->accountant)
        ->postJson("/api/tickets/{$ticket->id}/feedback", [
            'rating' => 5,
            'helpful' => true,
        ])
        ->assertForbidden();

    // Requester submits feedback
    $this->actingAs($this->member)
        ->postJson("/api/tickets/{$ticket->id}/feedback", [
            'rating' => 4,
            'helpful' => true,
            'feedback' => 'Quick and helpful response.',
        ])
        ->assertOk()
        ->assertJsonPath('data.requester_rating', 4)
        ->assertJsonPath('data.requester_helpful', true)
        ->assertJsonPath('data.requester_feedback', 'Quick and helpful response.');

    // Duplicate feedback submission is rejected
    $this->actingAs($this->member)
        ->postJson("/api/tickets/{$ticket->id}/feedback", [
            'rating' => 1,
            'helpful' => false,
        ])
        ->assertForbidden();
});

test('only admin can update auto-close settings', function () {
    $this->actingAs($this->admin)
        ->getJson('/api/tickets/auto-close-settings')
        ->assertOk()
        ->assertJsonPath('data.enabled', true)
        ->assertJsonPath('data.hours', 24);

    $this->actingAs($this->manager)
        ->putJson('/api/tickets/auto-close-settings', ['enabled' => true, 'hours' => 48])
        ->assertForbidden();

    $this->actingAs($this->accountant)
        ->putJson('/api/tickets/auto-close-settings', ['enabled' => true, 'hours' => 48])
        ->assertForbidden();

    $this->actingAs($this->member)
        ->putJson('/api/tickets/auto-close-settings', ['enabled' => true, 'hours' => 48])
        ->assertForbidden();

    $this->actingAs($this->admin)
        ->putJson('/api/tickets/auto-close-settings', ['enabled' => true, 'hours' => 48])
        ->assertOk()
        ->assertJsonPath('data.enabled', true)
        ->assertJsonPath('data.hours', 48);

    expect((int) SystemSetting::get('ticket_auto_close_hours'))->toBe(48);
});

test('auto-close command enforces unassigned, no-officer-chat, and waiting-on-officer safeguards', function () {
    $oldTime = now()->subHours(30);

    // 1. Unassigned ticket with old officer chat -> MUST NOT close
    $unassigned = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => null,
        'subject' => 'Unassigned ticket',
        'category' => 'other',
        'priority' => 'medium',
        'status' => 'in_progress',
        'last_reply_at' => $oldTime,
    ]);
    $m1 = new TicketMessage([
        'ticket_id' => $unassigned->id,
        'user_id' => $this->manager->id,
        'message' => 'Officer replied while unassigned.',
        'is_internal_note' => false,
    ]);
    $m1->timestamps = false;
    $m1->created_at = $oldTime;
    $m1->updated_at = $oldTime;
    $m1->save();

    // 2. Assigned ticket with ONLY internal officer note (no public officer chat) -> MUST NOT close
    $internalOnly = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->accountant->id,
        'subject' => 'Internal note only',
        'category' => 'loans',
        'priority' => 'medium',
        'status' => 'open',
        'last_reply_at' => $oldTime,
    ]);
    $m2a = new TicketMessage([
        'ticket_id' => $internalOnly->id,
        'user_id' => $this->member->id,
        'message' => 'Please help with my loan.',
        'is_internal_note' => false,
    ]);
    $m2a->timestamps = false;
    $m2a->created_at = $oldTime;
    $m2a->updated_at = $oldTime;
    $m2a->save();

    $m2b = new TicketMessage([
        'ticket_id' => $internalOnly->id,
        'user_id' => $this->accountant->id,
        'message' => 'Checking internal ledger note.',
        'is_internal_note' => true,
    ]);
    $m2b->timestamps = false;
    $m2b->created_at = $oldTime;
    $m2b->updated_at = $oldTime;
    $m2b->save();

    // 3. Assigned ticket where requester replied last (waiting on officer) -> MUST NOT close
    $waitingOnOfficer = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->accountant->id,
        'subject' => 'Waiting on officer follow-up',
        'category' => 'withdrawals',
        'priority' => 'high',
        'status' => 'in_progress',
        'last_reply_at' => $oldTime,
    ]);
    $m3a = new TicketMessage([
        'ticket_id' => $waitingOnOfficer->id,
        'user_id' => $this->accountant->id,
        'message' => 'Can you send the reference number?',
        'is_internal_note' => false,
    ]);
    $m3a->timestamps = false;
    $m3a->created_at = now()->subHours(36);
    $m3a->updated_at = now()->subHours(36);
    $m3a->save();

    $m3b = new TicketMessage([
        'ticket_id' => $waitingOnOfficer->id,
        'user_id' => $this->member->id,
        'message' => 'Here is the reference number.',
        'is_internal_note' => false,
    ]);
    $m3b->timestamps = false;
    $m3b->created_at = $oldTime;
    $m3b->updated_at = $oldTime;
    $m3b->save();

    // 4. Assigned ticket where officer replied 12h ago (below 24h default) -> MUST NOT close yet
    $recentOfficerReply = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->manager->id,
        'subject' => 'Recent officer reply',
        'category' => 'membership',
        'priority' => 'low',
        'status' => 'in_progress',
        'last_reply_at' => now()->subHours(12),
    ]);
    $m4 = new TicketMessage([
        'ticket_id' => $recentOfficerReply->id,
        'user_id' => $this->manager->id,
        'message' => 'Let us know if you need anything else.',
        'is_internal_note' => false,
    ]);
    $m4->timestamps = false;
    $m4->created_at = now()->subHours(12);
    $m4->updated_at = now()->subHours(12);
    $m4->save();

    // 5. Assigned ticket where officer replied 30h ago (> 24h default) -> MUST AUTO-CLOSE
    $eligible = Ticket::create([
        'user_id' => $this->member->id,
        'assigned_to' => $this->manager->id,
        'subject' => 'Stale waiting on requester',
        'category' => 'savings_deposits',
        'priority' => 'medium',
        'status' => 'in_progress',
        'last_reply_at' => $oldTime,
    ]);
    $m5 = new TicketMessage([
        'ticket_id' => $eligible->id,
        'user_id' => $this->manager->id,
        'message' => 'Please confirm if your passbook is updated.',
        'is_internal_note' => false,
    ]);
    $m5->timestamps = false;
    $m5->created_at = $oldTime;
    $m5->updated_at = $oldTime;
    $m5->save();

    $this->artisan('tickets:auto-close')
        ->expectsOutputToContain('Closed 1 ticket(s)')
        ->assertSuccessful();

    expect($unassigned->fresh()->status)->toBe('in_progress')
        ->and($internalOnly->fresh()->status)->toBe('open')
        ->and($waitingOnOfficer->fresh()->status)->toBe('in_progress')
        ->and($recentOfficerReply->fresh()->status)->toBe('in_progress')
        ->and($eligible->fresh()->status)->toBe('closed')
        ->and($eligible->fresh()->auto_closed)->toBeTrue()
        ->and($eligible->fresh()->closed_reason)->toBe('auto_inactivity')
        ->and($eligible->fresh()->closed_at)->not->toBeNull();

    $notification = Notification::where('user_id', $this->member->id)
        ->where('type', 'ticket_status')
        ->where('title', 'Ticket '.$eligible->ticket_number.' Auto-Closed')
        ->first();
    expect($notification)->not->toBeNull();

    // Now admin lowers threshold to 10 hours: recentOfficerReply (12h) becomes eligible
    $this->actingAs($this->admin)
        ->putJson('/api/tickets/auto-close-settings', ['enabled' => true, 'hours' => 10])
        ->assertOk();

    $this->artisan('tickets:auto-close')
        ->expectsOutputToContain('Closed 1 ticket(s)')
        ->assertSuccessful();

    expect($recentOfficerReply->fresh()->status)->toBe('closed')
        ->and($recentOfficerReply->fresh()->auto_closed)->toBeTrue();
});
