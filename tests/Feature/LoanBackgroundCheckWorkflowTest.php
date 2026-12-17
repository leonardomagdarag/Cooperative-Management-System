<?php

use App\Models\Account;
use App\Models\Loan;
use App\Models\LoanBackgroundCheck;
use App\Models\LoanBackgroundCheckDocument;
use App\Models\Notification;
use App\Models\User;
use App\Support\LoanBackgroundCheckCatalog;
use Database\Seeders\LoanProductSeeder;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\SystemSettingSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    $this->seed(SystemSettingSeeder::class);
    $this->seed(LoanProductSeeder::class);

    $this->manager = User::where('email', 'cooperative-fixture+manager@gmail.com')->firstOrFail();
    $this->loanOfficer = User::where('email', 'cooperative-fixture+loan@gmail.com')->firstOrFail();
    $this->borrower = User::where('user_number', 'USR000007')->firstOrFail();

    $this->chairman = User::factory()->create([
        'branch_id' => $this->manager->branch_id,
        'account_status' => 'active',
        'is_officer' => true,
        'role' => 'chairman',
    ]);
    $this->chairman->syncRoles(['chairman']);

    $this->loanOfficerB = User::factory()->create([
        'branch_id' => $this->loanOfficer->branch_id,
        'account_status' => 'active',
        'is_officer' => true,
        'role' => 'loan',
    ]);
    $this->loanOfficerB->syncRoles(['loan']);
});

function completeChecklistPayload(string $status = 'verified', array $overrides = []): array
{
    $checklist = LoanBackgroundCheckCatalog::defaultChecklist(false);

    return array_map(function (array $item) use ($status, $overrides): array {
        $itemKey = $item['key'];
        if (isset($overrides[$itemKey])) {
            return [
                'key' => $itemKey,
                'status' => $overrides[$itemKey]['status'] ?? $item['status'],
                'remarks' => $overrides[$itemKey]['remarks'] ?? '',
            ];
        }

        return [
            'key' => $itemKey,
            'status' => $item['required'] ? $status : 'not_applicable',
            'remarks' => $item['required'] ? 'Verified during field CI.' : '',
        ];
    }, $checklist);
}

test('full loan background check workflow from application through self-disbursement by general manager', function () {
    Storage::fake('local');

    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_product' => 'business',
        'loan_type' => 'business',
        'loan_amount' => 10000,
        'interest_rate' => 3,
        'term_months' => 6,
        'loan_status' => 'pending',
        'review_status' => null,
        'approved_by' => null,
        'approved_at' => null,
        'disbursed_at' => null,
    ]);

    // 1. Manager assigns loan officer
    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/assign", ['loan_officer_id' => $this->loanOfficer->id])
        ->assertOk()
        ->assertJsonPath('data.assigned_loan_officer_id', $this->loanOfficer->id)
        ->assertJsonPath('data.review_status', 'under_review');

    expect($loan->fresh()->assigned_loan_officer_id)->toBe($this->loanOfficer->id)
        ->and($loan->fresh()->review_status)->toBe('under_review')
        ->and(LoanBackgroundCheck::where('loan_id', $loan->id)->exists())->toBeTrue()
        ->and(Notification::where('user_id', $this->loanOfficer->id)->where('related_id', $loan->id)->exists())->toBeTrue();

    // 2. Loan officer saves a partial draft
    $partialChecklist = completeChecklistPayload('pending');
    $partialChecklist[0]['status'] = 'verified';

    $this->actingAs($this->loanOfficer)
        ->putJson("/api/loans/{$loan->id}/background-check", [
            'checklist' => $partialChecklist,
            'recommendation' => 'pending',
            'summary_notes' => 'Visited declared residence first.',
        ])
        ->assertOk()
        ->assertJsonPath('data.summary.verified_count', 1)
        ->assertJsonPath('data.summary.is_complete', false);

    // 3. Endorsing an incomplete checklist fails with 422
    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'endorse'])
        ->assertUnprocessable()
        ->assertJsonStructure(['message', 'errors' => ['background_check']]);

    // 4. Upload private CI evidence document and complete checklist
    $uploadRes = $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/background-check/documents", [
            'document' => UploadedFile::fake()->create('residence-visit.pdf', 120, 'application/pdf'),
            'checklist_item_key' => 'declared_address_verified',
            'caption' => 'Residence sketch and utility proof',
        ])
        ->assertCreated();

    $ciDocId = $uploadRes->json('document.id');

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'interview_conducted' => true,
            'interview_notes' => 'Applicant interviewed cleanly.',
            'recommendation' => 'recommended',
            'summary_notes' => 'All residence and income checks passed.',
        ])
        ->assertOk();

    $loan->refresh();
    expect($loan->review_status)->toBe('endorsed_for_approval')
        ->and($loan->review_status_label)->toBe('For Approval')
        ->and(Notification::where('user_id', $this->manager->id)->where('title', 'Loan Marked for Final Approval')->exists())->toBeTrue();

    // 5. Borrower privacy: background_check omitted on loan show and endpoints return 403
    $borrowerShow = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$loan->id}")
        ->assertOk();
    expect($borrowerShow->json())->not->toHaveKey('background_check');

    $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$loan->id}/background-check")
        ->assertForbidden();

    $this->actingAs($this->borrower)
        ->get("/api/loans/{$loan->id}/background-check/documents/{$ciDocId}")
        ->assertForbidden();

    // Officer CAN download private CI document
    $this->actingAs($this->manager)
        ->get("/api/loans/{$loan->id}/background-check/documents/{$ciDocId}")
        ->assertOk();

    // 6. General Manager approves the loan, locking the background check
    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'approve',
            'notes' => 'Approved based on clean CI report.',
        ])
        ->assertOk();

    $loan->refresh();
    $bgCheck = $loan->backgroundCheck()->firstOrFail();
    expect($loan->loan_status)->toBe('approved')
        ->and($loan->approved_by)->toBe($this->manager->id)
        ->and($bgCheck->locked_at)->not->toBeNull();

    // Locked CI rejects further edits, uploads, or deletions
    $this->actingAs($this->loanOfficer)
        ->putJson("/api/loans/{$loan->id}/background-check", ['checklist' => completeChecklistPayload('verified')])
        ->assertStatus(422);

    $loan->update(['loan_status' => 'pending']); // temporarily test locked CI guard directly
    $this->actingAs($this->loanOfficer)
        ->putJson("/api/loans/{$loan->id}/background-check", ['checklist' => completeChecklistPayload('verified')])
        ->assertStatus(409);
    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/background-check/documents", [
            'document' => UploadedFile::fake()->create('extra.pdf', 50, 'application/pdf'),
        ])
        ->assertStatus(409);
    $this->actingAs($this->loanOfficer)
        ->deleteJson("/api/loans/{$loan->id}/background-check/documents/{$ciDocId}")
        ->assertStatus(409);
    $loan->update(['loan_status' => 'approved']);

    // 7. General Manager can disburse their own approved loan
    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/disburse", ['destination' => 'cash'])
        ->assertOk();

    expect($loan->fresh()->loan_status)->toBe('active')
        ->and(LoanBackgroundCheckDocument::find($ciDocId))->not->toBeNull();
});

test('failed checklist item requires remarks and recommended_with_conditions with explicit conditions', function () {
    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_status' => 'pending',
        'review_status' => 'under_review',
        'assigned_loan_officer_id' => $this->loanOfficer->id,
    ]);

    // Missing remarks & wrong recommendation ('recommended') blocked
    $missingRemarks = completeChecklistPayload('verified', [
        'character_community_check' => ['status' => 'failed', 'remarks' => ''],
    ]);

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => $missingRemarks,
            'recommendation' => 'recommended',
        ])
        ->assertUnprocessable();

    // With remarks and 'recommended_with_conditions' + >=10-char conditions succeeds
    $withRemarks = completeChecklistPayload('verified', [
        'character_community_check' => ['status' => 'failed', 'remarks' => 'Neighbor unavailable during first visit.'],
    ]);

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => $withRemarks,
            'recommendation' => 'recommended_with_conditions',
            'conditions' => 'Require barangay clearance and second reference before release.',
        ])
        ->assertOk();

    expect($loan->fresh()->review_status)->toBe('endorsed_for_approval')
        ->and($loan->backgroundCheck()->first()->recommendation)->toBe('recommended_with_conditions');
});

test('general manager returning endorsed loan preserves assignment and unlocks CI for re-endorsement', function () {
    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_status' => 'pending',
        'review_status' => 'under_review',
        'assigned_loan_officer_id' => $this->loanOfficer->id,
    ]);

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'recommendation' => 'recommended',
        ])
        ->assertOk();

    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'return_for_review',
            'notes' => 'Double check secondary income details.',
        ])
        ->assertOk();

    $loan->refresh();
    $bgCheck = $loan->backgroundCheck()->firstOrFail();

    expect($loan->review_status)->toBe('under_review')
        ->and($loan->assigned_loan_officer_id)->toBe($this->loanOfficer->id)
        ->and($bgCheck->completed_at)->toBeNull()
        ->and($bgCheck->isLocked())->toBeFalse()
        ->and(Notification::where('user_id', $this->loanOfficer->id)->where('title', 'Loan Returned for Further Review')->exists())->toBeTrue();

    // Officer updates CI and re-endorses, then GM approves
    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'recommendation' => 'recommended',
            'summary_notes' => 'Re-verified secondary income.',
        ])
        ->assertOk();

    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'approve'])
        ->assertOk();

    expect($loan->fresh()->loan_status)->toBe('approved');
});

test('loan officer direct rejection requires min 10-char notes and locks background check', function () {
    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_status' => 'pending',
        'review_status' => 'under_review',
        'assigned_loan_officer_id' => $this->loanOfficer->id,
    ]);

    $this->actingAs($this->loanOfficer)
        ->putJson("/api/loans/{$loan->id}/background-check", [
            'checklist' => completeChecklistPayload('verified', [
                'declared_address_verified' => ['status' => 'failed', 'remarks' => 'No such house number'],
            ]),
            'recommendation' => 'not_recommended',
        ])
        ->assertOk();

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'reject',
            'notes' => 'Too short',
        ])
        ->assertUnprocessable();

    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'reject',
            'notes' => 'Applicant does not reside at declared address.',
        ])
        ->assertOk();

    $loan->refresh();
    expect($loan->loan_status)->toBe('rejected')
        ->and($loan->review_status)->toBe('review_rejected')
        ->and($loan->backgroundCheck()->first()->locked_at)->not->toBeNull();
});

test('assigned loan cannot be hijacked by another loan officer and manager can reassign', function () {
    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_status' => 'pending',
        'review_status' => null,
    ]);

    // Loan Officer A self-claims
    $this->actingAs($this->loanOfficer)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'start_review'])
        ->assertOk();

    // Loan Officer B gets 409 trying to hijack or edit
    $this->actingAs($this->loanOfficerB)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'start_review'])
        ->assertStatus(409);

    $this->actingAs($this->loanOfficerB)
        ->putJson("/api/loans/{$loan->id}/background-check", ['checklist' => completeChecklistPayload('verified')])
        ->assertStatus(409);

    $this->actingAs($this->loanOfficerB)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'recommendation' => 'recommended',
        ])
        ->assertStatus(409);

    // Manager reassigns to Loan Officer B
    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/assign", ['loan_officer_id' => $this->loanOfficerB->id])
        ->assertOk();

    // Now Loan Officer B can save and endorse
    $this->actingAs($this->loanOfficerB)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'recommendation' => 'recommended',
        ])
        ->assertOk();

    expect($loan->fresh()->review_status)->toBe('endorsed_for_approval')
        ->and($loan->fresh()->assigned_loan_officer_id)->toBe($this->loanOfficerB->id);
});

test('chairman endorsing does not auto-approve and still requires explicit approval step', function () {
    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_status' => 'pending',
        'review_status' => 'under_review',
    ]);

    $this->actingAs($this->chairman)
        ->postJson("/api/loans/{$loan->id}/review", [
            'action' => 'endorse',
            'checklist' => completeChecklistPayload('verified'),
            'recommendation' => 'recommended',
        ])
        ->assertOk();

    $loan->refresh();
    expect($loan->loan_status)->toBe('pending')
        ->and($loan->review_status)->toBe('endorsed_for_approval')
        ->and($loan->approved_by)->toBeNull();
});

test('loan officer cannot perform direct deposit, withdrawal, loan payment, or ledger entries', function () {
    $savings = Account::factory()->create([
        'user_id' => $this->borrower->id,
        'account_type' => 'savings',
        'balance' => 5000,
    ]);
    $loan = Loan::factory()->active()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
    ]);

    $this->actingAs($this->loanOfficer)
        ->postJson('/api/services/deposit', [
            'user_id' => $this->borrower->id,
            'account_type' => 'savings',
            'amount' => 500,
            'transaction_mode' => 'counter',
        ])
        ->assertForbidden();

    $this->actingAs($this->loanOfficer)
        ->postJson('/api/services/withdrawal', [
            'user_id' => $this->borrower->id,
            'amount' => 500,
            'transaction_mode' => 'counter',
        ])
        ->assertForbidden();

    $this->actingAs($this->loanOfficer)
        ->postJson('/api/services/loan-payment', [
            'user_id' => $this->borrower->id,
            'loan_id' => $loan->id,
            'amount' => 500,
            'transaction_mode' => 'counter',
        ])
        ->assertForbidden();

    $this->actingAs($this->loanOfficer)
        ->postJson('/api/ledger', [
            'transaction_type' => 'deposit',
            'account_id' => $savings->id,
            'amount' => 500,
        ])
        ->assertForbidden();

    // Loan officers CAN encode pending loans
    $this->actingAs($this->loanOfficer)
        ->postJson('/api/loans', [
            'user_id' => $this->borrower->id,
            'loan_product' => 'business',
            'loan_type' => 'business',
            'loan_status' => 'pending',
            'loan_amount' => 8000,
            'interest_rate' => 3,
            'term_months' => 6,
            'payment_frequency' => 'monthly',
            'applied_at' => now()->toDateString(),
            'branch_id' => $this->borrower->branch_id,
        ])
        ->assertCreated();
});

test('loan officer dashboard returns queue stats and increments assigned_to_me when a loan is assigned', function () {
    $this->actingAs($this->loanOfficer)
        ->getJson('/api/dashboard')
        ->assertOk()
        ->assertJsonStructure([
            'loans_pending',
            'assigned_to_me',
            'open_collection_runs',
        ])
        ->assertJsonPath('assigned_to_me', 0);

    $loan = Loan::factory()->create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->borrower->branch_id,
        'loan_product' => 'business',
        'loan_type' => 'business',
        'loan_amount' => 10000,
        'interest_rate' => 3,
        'term_months' => 6,
        'loan_status' => 'pending',
        'review_status' => null,
    ]);

    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/assign", ['loan_officer_id' => $this->loanOfficer->id])
        ->assertOk();

    $this->actingAs($this->loanOfficer)
        ->getJson('/api/dashboard')
        ->assertOk()
        ->assertJsonPath('assigned_to_me', 1);
});
