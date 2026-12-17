<?php

use App\Models\User;
use App\Services\BackupService;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Mail;
use Spatie\Activitylog\Models\Activity;

beforeEach(function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(UserSeeder::class);
    Mail::fake();
});

test('restore drill refuses an unconfigured verification database without maintenance', function () {
    config([
        'database.connections.restore_verification.database' => null,
        'database.connections.restore_verification.username' => null,
        'database.connections.restore_verification.password' => null,
    ]);

    expect(Artisan::call('backup:verify-restore'))->toBe(1)
        ->and(app()->maintenanceMode()->active())->toBeFalse()
        ->and(Activity::where('event', 'backup.restore_verification_failed')->exists())->toBeTrue();
});

test('restore drill refuses production database and production account before connecting', function () {
    config(['database.connections.sqlite.username' => 'production_test_user']);
    $production = config('database.connections.'.config('database.default'));
    config([
        'database.connections.restore_verification.database' => $production['database'],
        'database.connections.restore_verification.username' => 'verification_only',
        'database.connections.restore_verification.password' => 'test-secret',
    ]);
    expect(Artisan::call('backup:verify-restore'))->toBe(1);

    config([
        'database.connections.restore_verification.database' => 'disposable_restore_check',
        'database.connections.restore_verification.username' => $production['username'],
    ]);
    expect(Artisan::call('backup:verify-restore'))->toBe(1)
        ->and(app()->maintenanceMode()->active())->toBeFalse();
});

test('backup verify api endpoint requires backups.manage and exposes pass/fail result in index', function () {
    $member = User::factory()->create(['role' => 'member', 'email_verified_at' => now()]);
    $member->assignRole('member');

    $admin = User::factory()->create(['role' => 'admin', 'is_officer' => true, 'email_verified_at' => now()]);
    $admin->assignRole('admin');

    $this->actingAs($member)
        ->postJson('/api/backups/verify', ['create_backup' => true])
        ->assertForbidden();

    // When verification DB is unconfigured, API returns 422 with stored failure reason
    config([
        'database.connections.restore_verification.database' => null,
        'database.connections.restore_verification.username' => null,
        'database.connections.restore_verification.password' => null,
    ]);

    $failResponse = $this->actingAs($admin)
        ->postJson('/api/backups/verify', ['create_backup' => false])
        ->assertStatus(422);

    expect($failResponse->json('result.status'))->toBe('failed')
        ->and($failResponse->json('result.message'))->toContain('Configure a separate MySQL database');

    $indexAfterFail = $this->actingAs($admin)
        ->getJson('/api/backups')
        ->assertOk();
    expect($indexAfterFail->json('data.settings.verification.configured'))->toBeFalse()
        ->and($indexAfterFail->json('data.settings.verification.last_result.status'))->toBe('failed');
});

test('backup verify api endpoint returns 200 and verification status when restore drill passes', function () {
    $admin = User::factory()->create(['role' => 'admin', 'is_officer' => true, 'email_verified_at' => now()]);
    $admin->assignRole('admin');

    $mockStatus = [
        'configured' => true,
        'database' => 'settlers_restore_check',
        'last_result' => [
            'status' => 'passed',
            'archive' => 'Settlers Credit Cooperative/backup-daily-2026-12-03-07-00-00.zip',
            'checked_files' => 4,
            'table_counts' => ['users' => 10, 'loans' => 2, 'transactions' => 5],
            'message' => 'Restore drill passed.',
            'checked_at' => now()->toIso8601String(),
        ],
    ];

    $this->mock(BackupService::class, function ($mock) use ($mockStatus) {
        $mock->shouldReceive('verifyRestore')->once()->andReturn($mockStatus['last_result']);
        $mock->shouldReceive('verificationStatus')->once()->andReturn($mockStatus);
    });

    $passResponse = $this->actingAs($admin)
        ->postJson('/api/backups/verify', ['create_backup' => true])
        ->assertOk();

    expect($passResponse->json('result.status'))->toBe('passed')
        ->and($passResponse->json('data.last_result.table_counts.users'))->toBe(10);
});
