<?php

use App\Models\User;
use Database\Seeders\ChairmanSeeder;
use Database\Seeders\QaChairmanSeeder;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\Hash;

test('seeded accounts use the requested role passwords and the shared member password', function () {
    $this->seed([SpatieRolePermissionSeeder::class, UserSeeder::class, ChairmanSeeder::class]);

    $passwords = [
        'developer' => 'FixtureOnly#Developer',
        'admin' => 'FixtureOnly#Admin',
        'manager' => 'FixtureOnly#Manager',
        'accountant' => 'FixtureOnly#Accountant',
        'loan' => 'FixtureOnly#Loan',
        'chairman' => 'FixtureOnly#Chairman',
        'member' => 'FixtureOnly#Members',
    ];

    foreach (User::all() as $user) {
        expect(Hash::check($passwords[$user->primary_role], $user->password))->toBeTrue()
            ->and(Hash::check('password', $user->password))->toBeFalse();
    }

    foreach (['admin', 'member', 'chairman'] as $role) {
        User::role($role)->firstOrFail()->update(['password' => 'PersonallyChanged456!']);
    }

    $this->seed([UserSeeder::class, ChairmanSeeder::class]);

    foreach (['admin', 'member', 'chairman'] as $role) {
        expect(Hash::check('PersonallyChanged456!', User::role($role)->firstOrFail()->password))->toBeTrue();
    }
});

test('the QA chairman fixture uses the same default password', function () {
    $this->seed([SpatieRolePermissionSeeder::class, QaChairmanSeeder::class]);

    expect(Hash::check('FixtureOnly#Chairman', User::role('chairman')->firstOrFail()->password))->toBeTrue();
});

test('seeded members use first.lastname@gmail.com logins and forward OTP delivery to cooperative-fixture+', function () {
    $this->seed([SpatieRolePermissionSeeder::class, UserSeeder::class]);

    $arjay = User::where('user_number', 'USR000007')->firstOrFail();
    expect($arjay->deliveryEmail())->toBe('arjay.ramos@gmail.com');

    config([
        'seeders.member_gmail_forwarding_prefix' => 'cooperative-fixture',
        'seeders.member_gmail_forwarding_exempt' => 'cooperative-fixture-member@gmail.com',
    ]);

    expect($arjay->email)->toBe('arjay.ramos@gmail.com')
        ->and($arjay->deliveryEmail())->toBe('cooperative-fixture+arjay.ramos@gmail.com');

    $leo = User::where('email', 'cooperative-fixture-member@gmail.com')->firstOrFail();
    expect($leo->email)->toBe('cooperative-fixture-member@gmail.com')
        ->and($leo->deliveryEmail())->toBe('cooperative-fixture-member@gmail.com');
});

test('officer seeders use the configured domain when SEED_OFFICER_EMAIL_DOMAIN is set without duplicating accounts', function () {
    $this->seed([SpatieRolePermissionSeeder::class, UserSeeder::class, ChairmanSeeder::class]);

    expect(User::where('user_number', 'USR000002')->value('email'))->toBe('cooperative-fixture+admin@gmail.com')
        ->and(User::where('user_number', 'USR000006')->value('email'))->toBe('cooperative-fixture+chairman@gmail.com');

    config(['seeders.officer_email_domain' => 'example.test']);

    $this->seed([UserSeeder::class, ChairmanSeeder::class]);

    expect(User::where('user_number', 'USR000002')->value('email'))->toBe('admin@example.test')
        ->and(User::where('user_number', 'USR000003')->value('email'))->toBe('manager@example.test')
        ->and(User::where('user_number', 'USR000004')->value('email'))->toBe('accountant@example.test')
        ->and(User::where('user_number', 'USR000006')->value('email'))->toBe('chairman@example.test')
        ->and(User::whereIn('user_number', ['USR000002', 'USR000003', 'USR000004', 'USR000006'])->count())->toBe(4);
});
