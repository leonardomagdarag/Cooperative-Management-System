<?php

use App\Models\Account;
use App\Models\Loan;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\UserSeeder;

test('report endpoints return paginated report data for admins', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);

    $admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $admin->givePermissionTo('reports.view');

    $this->actingAs($admin)->getJson('/api/reports/options')
        ->assertOk()
        ->assertJsonStructure([
            'members' => ['*' => ['id', 'name']],
            'expense_categories',
        ]);

    $this->actingAs($admin)->getJson('/api/reports/financial?from=2024-01-01&to=2024-01-31')
        ->assertOk()
        ->assertJsonStructure([
            'start', 'end',
            'total_deposits', 'total_withdrawals', 'total_loan_releases', 'total_loan_repayments',
            'total_interest_earned', 'total_fees', 'total_expenses', 'net',
        ]);

    foreach (['/api/reports/member-savings', '/api/reports/loans', '/api/reports/payments', '/api/reports/expenses', '/api/reports/member-activity'] as $endpoint) {
        $this->actingAs($admin)->getJson($endpoint)
            ->assertOk()
            ->assertJsonStructure([
                'data',
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);
    }
});

test('report endpoints require the reports.view permission', function () {
    $this->seed(SpatieRolePermissionSeeder::class);

    $member = User::factory()->create([
        'email' => 'report-member@example.com',
        'password' => 'password',
        'role' => 'member',
    ]);
    $member->assignRole('member');

    $this->actingAs($member)
        ->getJson('/api/reports/financial')
        ->assertForbidden();
});

test('financial report aggregates interest cash receipts and excludes rejected or cancelled loans', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);

    $admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $admin->givePermissionTo('reports.view');
    $admin->givePermissionTo('reports.financial');
    $member = User::factory()->create();
    $member->assignRole('member');

    // Rejected loan in range: should contribute 0 to interest
    Loan::factory()->create([
        'user_id' => $member->id,
        'loan_amount' => 50000,
        'interest_rate' => 5.0,
        'term_months' => 12,
        'loan_status' => 'rejected',
        'applied_at' => '2024-05-01',
    ]);

    // Pending loan in range: should contribute 0 to interest
    Loan::factory()->create([
        'user_id' => $member->id,
        'loan_amount' => 40000,
        'interest_rate' => 5.0,
        'term_months' => 12,
        'loan_status' => 'pending',
        'applied_at' => '2024-05-02',
    ]);

    // Active loan: 10,000 at 2% monthly for 10 months -> total interest = 2,000, total payable = 12,000. Interest ratio = 2000/12000 = 1/6
    $activeLoan = Loan::factory()->create([
        'user_id' => $member->id,
        'loan_amount' => 10000,
        'interest_rate' => 2.0,
        'term_months' => 10,
        'loan_status' => 'active',
        'applied_at' => '2024-05-03',
        'approved_at' => '2024-05-03',
    ]);

    $account = Account::factory()->create([
        'user_id' => $member->id,
        'account_type' => 'savings',
    ]);

    // Completed payment in range: 1,200. Interest part = 1200 * (2000 / 12000) = 200.00
    Transaction::factory()->create([
        'account_id' => $account->id,
        'loan_id' => $activeLoan->id,
        'transaction_type' => 'loan_payment',
        'amount' => 1200,
        'status' => 'completed',
        'transaction_date' => '2024-05-15',
    ]);

    $response = $this->actingAs($admin)
        ->getJson('/api/reports/financial?from=2024-05-01&to=2024-05-31')
        ->assertOk();

    // total_interest_earned should be exactly 200.00 (from the 1200 repayment), NOT inflated by rejected/pending loans
    expect((float) $response->json('total_interest_earned'))->toBe(200.0)
        ->and((float) $response->json('projected_interest'))->toBe(2000.0);
});

test('financial report nets completed transaction reversals from aggregate totals', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);

    $admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $admin->givePermissionTo('reports.view');
    $member = User::factory()->create();
    $account = Account::factory()->create(['user_id' => $member->id, 'account_type' => 'savings']);
    $date = now()->toDateString();

    $reversed = Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'loan_payment',
        'amount' => 6800,
        'status' => 'completed',
        'transaction_date' => $date,
    ]);

    Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'loan_payment',
        'amount' => 6800,
        'status' => 'completed',
        'transaction_date' => $date,
        'reversal_of_id' => $reversed->id,
    ]);

    Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'loan_payment',
        'amount' => 1200,
        'status' => 'completed',
        'transaction_date' => $date,
    ]);

    $response = $this->actingAs($admin)
        ->getJson('/api/reports/financial?from='.$date.'&to='.$date)
        ->assertOk();

    expect((float) $response->json('total_loan_repayments'))->toBe(1200.0)
        ->and((float) $response->json('net'))->toBe(1200.0);
});

test('financial report counts credited interest as cash separately from collected loan interest', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);

    $admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $admin->givePermissionTo('reports.view');
    $admin->givePermissionTo('reports.financial');
    $member = User::factory()->create();
    $account = Account::factory()->create(['user_id' => $member->id, 'account_type' => 'savings']);
    $date = now()->toDateString();

    Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'interest',
        'amount' => 55,
        'status' => 'completed',
        'transaction_date' => $date,
    ]);

    $response = $this->actingAs($admin)
        ->getJson('/api/reports/financial?from='.$date.'&to='.$date)
        ->assertOk();

    expect((float) $response->json('total_interest_credits'))->toBe(55.0)
        ->and((float) $response->json('total_interest_earned'))->toBe(0.0)
        ->and((float) $response->json('net'))->toBe(55.0)
        ->and((float) $response->json('monthly_series.5.interest_credits'))->toBe(55.0);

    $this->actingAs($admin)
        ->getJson('/api/reports/member-savings?from='.$date.'&to='.$date.'&member_id='.$member->id)
        ->assertOk()
        ->assertJsonPath('data.0.total_interest_credits', 55);

    $this->actingAs($admin)
        ->getJson('/api/reports/balance-sheet?from='.$date.'&to='.$date)
        ->assertOk()
        ->assertJsonPath('period_movement.inflows', 55);

    $dashboard = $this->actingAs($admin)->getJson('/api/dashboard')->assertOk();
    expect((float) $dashboard->json('month_interest_credits'))->toBe(55.0)
        ->and((float) $dashboard->json('month_net'))->toBe(55.0);
});

test('member financial history filters interest and supports safe sorting', function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);

    $admin = User::where('email', 'cooperative-fixture+admin@gmail.com')->firstOrFail();
    $admin->givePermissionTo('reports.view');
    $member = User::factory()->create();
    $account = Account::factory()->create(['user_id' => $member->id, 'account_type' => 'savings']);

    Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'interest',
        'amount' => 25,
        'status' => 'completed',
        'transaction_date' => '2024-06-02',
    ]);
    Transaction::factory()->create([
        'account_id' => $account->id,
        'transaction_type' => 'deposit',
        'amount' => 100,
        'status' => 'completed',
        'transaction_date' => '2024-06-01',
    ]);

    $response = $this->actingAs($admin)->getJson('/api/reports/member-activity?from=2024-06-01&to=2024-06-30&member_id='.$member->id.'&activity_type=interest&sort_by=amount&sort_direction=asc')
        ->assertOk()
        ->assertJsonPath('data.0.transaction_type', 'interest')
        ->assertJsonPath('data.0.amount', 25)
        ->assertJsonPath('meta.total', 1);
});
