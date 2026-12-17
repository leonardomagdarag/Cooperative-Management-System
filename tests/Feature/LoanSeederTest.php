<?php

use App\Models\Loan;
use App\Models\LoanBackgroundCheck;
use App\Models\User;
use App\Support\PermissionCatalog;
use Database\Seeders\LoanSeeder;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\UserSeeder;

test('loan seeder always gives leo magdarag an active loan', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    $this->seed(LoanSeeder::class);

    $leo = User::query()->where('email', 'cooperative-fixture-member@gmail.com')->first();

    expect($leo)->not->toBeNull();

    $leoLoans = Loan::query()->where('user_id', $leo->id)->get();

    expect($leoLoans)->toHaveCount(1);
    expect($leoLoans->first()->loan_status)->toBe('active');
});

test('loan seeder attaches co-makers to every seeded loan', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    $this->seed(LoanSeeder::class);

    $loans = Loan::with('groupMembers')->get();

    expect($loans)->toHaveCount(15);

    foreach ($loans as $loan) {
        expect($loan->groupMembers)->not->toBeEmpty()
            ->and($loan->groupMembers->pluck('id')->all())->not->toContain($loan->user_id);
    }
});

test('loan officer role is part of the role catalog and seeded reviewed loans include background checks', function () {
    expect(PermissionCatalog::rolePresets())->toHaveKey('loan')
        ->and(PermissionCatalog::officerRoles())->toContain('loan');

    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    $this->seed(LoanSeeder::class);

    $loanOfficer = User::query()->where('email', 'cooperative-fixture+loan@gmail.com')->firstOrFail();
    expect($loanOfficer->hasRole('loan'))->toBeTrue();

    $reviewedLoans = Loan::query()->whereNotNull('reviewed_by')->get();
    expect($reviewedLoans)->not->toBeEmpty()
        ->and(LoanBackgroundCheck::count())->toBeGreaterThan(0);

    foreach ($reviewedLoans as $loan) {
        expect($loan->assigned_loan_officer_id)->toBe($loanOfficer->id);
    }
});
