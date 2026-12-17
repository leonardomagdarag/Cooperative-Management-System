<?php

use App\Mail\ContactMessageMail;
use App\Models\Announcement;
use App\Models\Loan;
use App\Models\Notification;
use App\Models\User;
use App\Services\NotificationService;
use Database\Seeders\ChairmanSeeder;
use Database\Seeders\LoanProductSeeder;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    $this->seed(ChairmanSeeder::class);
    $this->seed(LoanProductSeeder::class);

    $this->admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $this->chairman = User::where('email', 'cooperative-fixture+chairman@gmail.com')->firstOrFail();
    $this->manager = User::where('email', 'cooperative-fixture+manager@gmail.com')->firstOrFail();
    $this->member = User::where('email', 'arjay.ramos@gmail.com')->firstOrFail();
});

test('officer creation succeeds without agreement field while member creation still requires it', function () {
    $officerEmail = 'rafael.mendoza.qa@example.com';

    $this->actingAs($this->admin)
        ->withSession(['verified_officer_email' => $officerEmail])
        ->postJson('/api/members', [
            'first_name' => 'Rafael',
            'last_name' => 'Mendoza',
            'birth_date' => '1988-03-22',
            'gender' => 'male',
            'civil_status' => 'married',
            'title' => 'Manager',
            'email' => $officerEmail,
            'phone_number' => '09179876502',
            'role' => 'manager',
            'password' => 'QaOfficer#2026',
            'password_confirmation' => 'QaOfficer#2026',
        ])
        ->assertSuccessful();

    expect(User::where('email', $officerEmail)->exists())->toBeTrue();

    $memberEmail = 'marisol.member.qa@example.com';

    $this->actingAs($this->manager)
        ->withSession(['verified_officer_email' => $memberEmail])
        ->postJson('/api/members', [
            'first_name' => 'Marisol',
            'last_name' => 'Bautista',
            'birth_date' => '1989-07-14',
            'gender' => 'female',
            'civil_status' => 'married',
            'email' => $memberEmail,
            'phone_number' => '09171234501',
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['agreement']);
});

test('contact message mailable renders body without colliding with reserved Laravel $message variable', function () {
    $mailable = new ContactMessageMail(
        'Elena Navarro',
        'elena.navarro@example.com',
        'I would like to inquire about cooperative membership requirements.'
    );

    $rendered = $mailable->render();

    expect($rendered)
        ->toContain('Elena Navarro')
        ->toContain('elena.navarro@example.com')
        ->toContain('I would like to inquire about cooperative membership requirements.');

    Mail::fake();
    Mail::to('system@example.com')->send($mailable);
    Mail::assertSent(ContactMessageMail::class);
});

test('announcement email batch dispatch completes without calling missing total() method', function () {
    Bus::fake();
    Log::spy();

    $announcement = Announcement::create([
        'title' => 'Year-End Savings Cut-Off',
        'content' => 'Cleared deposits on or before Dec 20 qualify for interest posting.',
        'type' => 'announcement',
        'visibility' => ['everyone'],
        'user_id' => $this->admin->id,
    ]);

    app(NotificationService::class)->notifyNewAnnouncement($announcement, true);

    Bus::assertBatched(fn ($batch) => $batch->name === 'announcement-emails');
    Log::shouldNotHaveReceived('error');
});

test('loan index includes approved_by and pending loan show exposes non-zero estimated interest', function () {
    $loan = Loan::create([
        'user_id' => $this->member->id,
        'branch_id' => $this->member->branch_id,
        'loan_number' => 'LOAN999001',
        'loan_type' => 'business',
        'loan_product' => 'business',
        'loan_amount' => 15000,
        'principal_amount' => 15000,
        'interest_rate' => 3.0,
        'term_months' => 6,
        'payment_frequency' => 'monthly',
        'loan_status' => 'approved',
        'applied_at' => now(),
        'approved_at' => now(),
        'approved_by' => $this->chairman->id,
    ]);

    $indexResponse = $this->actingAs($this->chairman)
        ->getJson('/api/loans?search=LOAN999001')
        ->assertOk();

    expect($indexResponse->json('data.0.approved_by'))->toBe($this->chairman->id);

    $pendingLoan = Loan::create([
        'user_id' => $this->member->id,
        'branch_id' => $this->member->branch_id,
        'loan_number' => 'LOAN999002',
        'loan_type' => 'business',
        'loan_product' => 'business',
        'loan_amount' => 15000,
        'principal_amount' => 15000,
        'interest_rate' => 3.0,
        'term_months' => 6,
        'payment_frequency' => 'monthly',
        'loan_status' => 'pending',
        'applied_at' => now(),
    ]);

    $showResponse = $this->actingAs($this->member)
        ->getJson("/api/loans/{$pendingLoan->id}")
        ->assertOk();

    expect((float) $showResponse->json('estimated_total_repayment'))->toBe(17700.0)
        ->and((float) $showResponse->json('estimated_interest'))->toBe(2700.0);

    $memberLoansResponse = $this->actingAs($this->member)
        ->getJson('/api/member-loans')
        ->assertOk();

    $pendingMemberLoan = collect($memberLoansResponse->json('data'))
        ->firstWhere('loan_number', 'LOAN999002');

    expect($pendingMemberLoan)->not->toBeNull()
        ->and((float) $pendingMemberLoan['estimated_total_repayment'])->toBe(17700.0)
        ->and((float) $pendingMemberLoan['estimated_interest'])->toBe(2700.0);

    // Prevent unused variable warning
    expect($loan->id)->toBeGreaterThan(0);
});

test('single failed login attempt does not emit 0-attempt multiple failed login alert', function () {
    Cache::flush();

    $this->postJson('/api/login', [
        'email' => $this->member->email,
        'password' => 'WrongPass123',
        'turnstile_token' => 'test-token',
    ])->assertStatus(422);

    $alerts = Notification::where('user_id', $this->member->id)
        ->where('title', 'Multiple Failed Login Attempts')
        ->count();

    expect($alerts)->toBe(0);
});
