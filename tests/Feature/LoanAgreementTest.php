<?php

use App\Models\Address;
use App\Models\Beneficiary;
use App\Models\Branch;
use App\Models\Contact;
use App\Models\Loan;
use App\Models\LoanAgreement;
use App\Models\LoanProduct;
use App\Models\OfficerPermissionOverride;
use App\Models\PersonalData;
use App\Models\User;
use Database\Seeders\LoanProductSeeder;
use Database\Seeders\SpatieRolePermissionSeeder;
use Database\Seeders\SystemSettingSeeder;

beforeEach(function () {
    $this->seed(SpatieRolePermissionSeeder::class);
    $this->seed(SystemSettingSeeder::class);
    $this->seed(LoanProductSeeder::class);

    $this->branch = Branch::create([
        'name' => 'Calauan Main Branch',
        'is_head_office' => true,
        'is_active' => true,
    ]);

    $this->otherBranch = Branch::create([
        'name' => 'San Pablo Branch',
        'is_head_office' => false,
        'is_active' => true,
    ]);

    $this->admin = User::factory()->create([
        'role' => 'admin',
        'is_officer' => true,
        'branch_id' => $this->branch->id,
        'email_verified_at' => now(),
    ]);
    $this->admin->assignRole('admin');

    $managerPd = PersonalData::create([
        'first_name' => 'Desiree',
        'last_name' => 'Gamo',
    ]);
    $this->manager = User::factory()->create([
        'role' => 'manager',
        'is_officer' => true,
        'branch_id' => $this->branch->id,
        'personal_data_id' => $managerPd->id,
        'email_verified_at' => now(),
    ]);
    $this->manager->assignRole('manager');

    $chairmanPd = PersonalData::create([
        'first_name' => 'Roberto',
        'last_name' => 'Santos',
    ]);
    $this->chairman = User::factory()->create([
        'role' => 'chairman',
        'is_officer' => true,
        'branch_id' => $this->branch->id,
        'personal_data_id' => $chairmanPd->id,
        'email_verified_at' => now(),
    ]);
    $this->chairman->assignRole('chairman');

    $officerPd = PersonalData::create([
        'first_name' => 'Elena',
        'last_name' => 'Cruz',
    ]);
    $this->loanOfficer = User::factory()->create([
        'role' => 'accountant',
        'is_officer' => true,
        'branch_id' => $this->branch->id,
        'personal_data_id' => $officerPd->id,
        'email_verified_at' => now(),
    ]);
    $this->loanOfficer->assignRole('accountant');

    $this->otherBranchOfficer = User::factory()->create([
        'role' => 'accountant',
        'is_officer' => true,
        'branch_id' => $this->otherBranch->id,
        'email_verified_at' => now(),
    ]);
    $this->otherBranchOfficer->assignRole('accountant');
    OfficerPermissionOverride::create([
        'user_id' => $this->otherBranchOfficer->id,
        'permission' => 'branches.bypass',
        'effect' => OfficerPermissionOverride::EFFECT_DISALLOW,
    ]);

    $address = Address::create([
        'street' => 'Block 10 Phase 4',
        'barangay' => 'Sto Tomas',
        'city_municipality' => 'Calauan',
        'province' => 'Laguna',
        'zip_code' => '4012',
    ]);

    $contact = Contact::create([
        'phone_no' => '09171234567',
        'email' => 'juan.delacruz@example.com',
    ]);

    $personalData = PersonalData::create([
        'first_name' => 'Juan',
        'mid_name' => 'Reyes',
        'last_name' => 'Dela Cruz',
        'birth_date' => now()->subYears(34)->format('Y-m-d'),
        'civil_status' => 'married',
        'address_id' => $address->id,
        'contact_id' => $contact->id,
    ]);

    $this->borrower = User::factory()->create([
        'role' => 'member',
        'branch_id' => $this->branch->id,
        'personal_data_id' => $personalData->id,
        'email_verified_at' => now(),
    ]);
    $this->borrower->assignRole('member');

    Beneficiary::create([
        'user_id' => $this->borrower->id,
        'first_name' => 'Maria',
        'mid_name' => 'Santos',
        'last_name' => 'Dela Cruz',
        'birth_date' => now()->subYears(32)->format('Y-m-d'),
        'relationship' => 'Spouse',
    ]);

    $this->otherMember = User::factory()->create([
        'role' => 'member',
        'branch_id' => $this->branch->id,
        'email_verified_at' => now(),
    ]);
    $this->otherMember->assignRole('member');
});

function createEndorsedLoan(User $borrower, Branch $branch, User $reviewer, string $productCode = 'business', array $overrides = []): Loan
{
    return Loan::create(array_merge([
        'user_id' => $borrower->id,
        'branch_id' => $branch->id,
        'loan_type' => $productCode,
        'loan_product' => $productCode,
        'loan_amount' => 12000,
        'principal_amount' => 12000,
        'interest_rate' => $productCode === 'special' ? 2.0 : 3.0,
        'term_months' => 6,
        'payment_frequency' => 'bi-weekly',
        'loan_status' => 'pending',
        'review_status' => 'endorsed_for_approval',
        'reviewed_by' => $reviewer->id,
        'reviewed_at' => now(),
        'applied_at' => now(),
    ], $overrides));
}

test('final approval by manager automatically creates an immutable loan agreement snapshot', function () {
    $loan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');

    $response = $this->actingAs($this->manager)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'approve'])
        ->assertOk();

    $response->assertJsonPath('has_agreement', true);

    $agreement = LoanAgreement::where('loan_id', $loan->id)->first();
    expect($agreement)->not->toBeNull()
        ->and($agreement->agreement_number)->toBe('AGR-'.$loan->loan_number)
        ->and($agreement->data_snapshot['member_name'])->toBe('Juan Reyes Dela Cruz')
        ->and((int) $agreement->data_snapshot['member_age'])->toBe(34)
        ->and($agreement->data_snapshot['member_address'])->toContain('Block 10 Phase 4')
        ->and($agreement->data_snapshot['member_contact'])->toBe('09171234567')
        ->and($agreement->data_snapshot['spouse_name'])->toBe('Maria Santos Dela Cruz')
        ->and($agreement->data_snapshot['approver_name'])->toBe('Desiree Gamo')
        ->and((float) $agreement->data_snapshot['principal_installment'])->toBe(2000.0)
        ->and((float) $agreement->data_snapshot['interest_installment'])->toBe(360.0);
});

test('chairman endorse auto-approves and generates special loan agreement template', function () {
    $loan = Loan::create([
        'user_id' => $this->borrower->id,
        'branch_id' => $this->branch->id,
        'loan_type' => 'special',
        'loan_product' => 'special',
        'loan_amount' => 10000,
        'principal_amount' => 10000,
        'interest_rate' => 2.0,
        'term_months' => 5,
        'payment_frequency' => 'bi-weekly',
        'loan_status' => 'pending',
        'review_status' => 'under_review',
        'reviewed_by' => $this->chairman->id,
        'reviewed_at' => now(),
        'applied_at' => now(),
    ]);

    $response = $this->actingAs($this->chairman)
        ->postJson("/api/loans/{$loan->id}/review", ['action' => 'endorse'])
        ->assertOk();

    $response->assertJsonPath('has_agreement', true);

    $agreementResponse = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$loan->id}/agreement")
        ->assertOk();

    $payload = $agreementResponse->json('data');
    expect($payload['template']['title'])->toBe('Special Loan Application')
        ->and($payload['template']['show_insurance_column'])->toBeFalse()
        ->and($payload['template']['show_share_capital_column'])->toBeFalse()
        ->and($payload['template']['show_savings_column'])->toBeTrue()
        ->and($payload['template']['include_co_borrower'])->toBeFalse()
        ->and($payload['rendered']['penalty_clause'])->toContain('igagarantiya ko ang aking')
        ->and($payload['rendered']['general_manager_name'])->toBe('Roberto Santos')
        ->and($payload['rendered']['approval_clause'])->toContain('SETTLERS CREDIT COOPERATIVE');
});

test('pending or rejected loans cannot generate or download agreements', function () {
    $pendingLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');

    $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$pendingLoan->id}/agreement")
        ->assertStatus(422);

    $this->actingAs($this->borrower)
        ->get("/api/loans/{$pendingLoan->id}/agreement/pdf")
        ->assertStatus(422);

    $pendingLoan->update(['loan_status' => 'rejected']);

    $this->actingAs($this->manager)
        ->getJson("/api/loans/{$pendingLoan->id}/agreement")
        ->assertStatus(422);
});

test('agreement access and pdf download enforce borrower and branch authorization', function () {
    $loan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');
    $this->actingAs($this->manager)->postJson("/api/loans/{$loan->id}/review", ['action' => 'approve'])->assertOk();

    // Borrowing member and same-branch loan officer can view & download PDF
    $this->actingAs($this->borrower)->getJson("/api/loans/{$loan->id}/agreement")->assertOk();
    $this->actingAs($this->loanOfficer)->getJson("/api/loans/{$loan->id}/agreement")->assertOk();

    $pdfResponse = $this->actingAs($this->borrower)->get("/api/loans/{$loan->id}/agreement/pdf");
    $pdfResponse->assertOk();
    expect($pdfResponse->headers->get('content-type'))->toContain('application/pdf')
        ->and(substr($pdfResponse->getContent(), 0, 4))->toBe('%PDF');

    // Unrelated member and other-branch loan officer are denied
    $this->actingAs($this->otherMember)->getJson("/api/loans/{$loan->id}/agreement")->assertForbidden();
    $this->actingAs($this->otherBranchOfficer)->getJson("/api/loans/{$loan->id}/agreement")->assertForbidden();
    $this->actingAs($this->otherMember)->get("/api/loans/{$loan->id}/agreement/pdf")->assertForbidden();
});

test('admin can edit loan product agreement template while preserving existing snapshots', function () {
    $businessProduct = LoanProduct::where('code', 'business')->firstOrFail();

    // Approve first loan under original template
    $firstLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');
    $this->actingAs($this->manager)->postJson("/api/loans/{$firstLoan->id}/review", ['action' => 'approve'])->assertOk();

    $customTemplate = $businessProduct->agreement_template;
    $customTemplate['title'] = 'Updated Custom Business Agreement';
    $customTemplate['general_manager_name'] = 'Custom General Manager';

    $this->actingAs($this->admin)
        ->putJson("/api/loan-products/{$businessProduct->id}", [
            'code' => $businessProduct->code,
            'name' => $businessProduct->name,
            'description' => $businessProduct->description,
            'base_type' => $businessProduct->base_type,
            'icon' => $businessProduct->icon,
            'interest_rate' => (float) $businessProduct->interest_rate,
            'penalty_type' => $businessProduct->penalty_type,
            'penalty_amount' => (float) $businessProduct->penalty_amount,
            'penalty_frequency' => $businessProduct->penalty_frequency,
            'interest_extension_penalty' => (bool) $businessProduct->interest_extension_penalty,
            'max_amount' => (float) $businessProduct->max_amount,
            'max_term' => (int) $businessProduct->max_term,
            'is_active' => (bool) $businessProduct->is_active,
            'requires_no_existing_loan' => (bool) $businessProduct->requires_no_existing_loan,
            'minimum_share_capital' => (float) $businessProduct->minimum_share_capital,
            'minimum_membership_years' => (int) $businessProduct->minimum_membership_years,
            'required_co_makers' => (int) $businessProduct->required_co_makers,
            'requires_interview' => (bool) $businessProduct->requires_interview,
            'requires_special_eligibility' => (bool) $businessProduct->requires_special_eligibility,
            'sort_order' => (int) $businessProduct->sort_order,
            'agreement_template' => $customTemplate,
        ])
        ->assertOk();

    // First loan retains original immutable snapshot
    $firstPayload = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$firstLoan->id}/agreement")
        ->assertOk()
        ->json('data');
    expect($firstPayload['rendered']['title'])->toBe('Business Loan Application');

    // Second loan approved after edit uses updated template
    $secondLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');
    $this->actingAs($this->manager)->postJson("/api/loans/{$secondLoan->id}/review", ['action' => 'approve'])->assertOk();

    $secondPayload = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$secondLoan->id}/agreement")
        ->assertOk()
        ->json('data');
    expect($secondPayload['rendered']['title'])->toBe('Updated Custom Business Agreement')
        ->and($secondPayload['rendered']['general_manager_name'])->toBe('Custom General Manager');
});

test('product deduction rules and approval overrides populate savings, deductions, and total payment', function () {
    $businessProduct = LoanProduct::where('code', 'business')->firstOrFail();
    $tpl = $businessProduct->agreement_template;
    $tpl['savings_mode'] = 'percent';
    $tpl['savings_value'] = 2; // 2% of 12,000 = 240.00
    $tpl['insurance_mode'] = 'fixed';
    $tpl['insurance_value'] = 50;
    $tpl['share_capital_mode'] = 'fixed';
    $tpl['share_capital_value'] = 100;
    $businessProduct->update(['agreement_template' => $tpl]);

    // 1. Product defaults flow into show() preview and approved agreement when not overridden
    $defaultLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');

    $showRes = $this->actingAs($this->manager)
        ->getJson("/api/loans/{$defaultLoan->id}")
        ->assertOk();
    expect((float) $showRes->json('agreement_defaults.principal_installment'))->toBe(2000.0)
        ->and((float) $showRes->json('agreement_defaults.interest_installment'))->toBe(360.0)
        ->and((float) $showRes->json('agreement_defaults.savings'))->toBe(240.0)
        ->and((float) $showRes->json('agreement_defaults.insurance'))->toBe(50.0)
        ->and((float) $showRes->json('agreement_defaults.share_capital'))->toBe(100.0)
        ->and((float) $showRes->json('agreement_defaults.total_payment'))->toBe(2750.0);

    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$defaultLoan->id}/review", ['action' => 'approve'])
        ->assertOk();

    $defaultAgreement = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$defaultLoan->id}/agreement")
        ->assertOk()
        ->json('data');
    expect((float) $defaultAgreement['loan_details']['savings_installment'])->toBe(240.0)
        ->and((float) $defaultAgreement['loan_details']['insurance_installment'])->toBe(50.0)
        ->and((float) $defaultAgreement['loan_details']['share_capital_installment'])->toBe(100.0)
        ->and((float) $defaultAgreement['loan_details']['total_payment'])->toBe(2750.0);

    // 2. Officer overrides at approval replace configured product defaults for that loan
    $overrideLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business');
    $this->actingAs($this->manager)
        ->postJson("/api/loans/{$overrideLoan->id}/review", [
            'action' => 'approve',
            'agreement_deductions' => [
                'savings' => 300,
                'insurance' => 75,
                'share_capital' => 150,
            ],
        ])
        ->assertOk();

    $overrideAgreement = $this->actingAs($this->borrower)
        ->getJson("/api/loans/{$overrideLoan->id}/agreement")
        ->assertOk()
        ->json('data');
    expect((float) $overrideAgreement['loan_details']['savings_installment'])->toBe(300.0)
        ->and((float) $overrideAgreement['loan_details']['insurance_installment'])->toBe(75.0)
        ->and((float) $overrideAgreement['loan_details']['share_capital_installment'])->toBe(150.0)
        ->and((float) $overrideAgreement['loan_details']['total_payment'])->toBe(2885.0);
});

test('total column label renders dynamically for weekly, bi-weekly, and monthly loans', function () {
    $monthlyLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'business', [
        'payment_frequency' => 'monthly',
    ]);
    $this->actingAs($this->manager)->postJson("/api/loans/{$monthlyLoan->id}/review", ['action' => 'approve'])->assertOk();
    $monthlyPayload = $this->actingAs($this->borrower)->getJson("/api/loans/{$monthlyLoan->id}/agreement")->assertOk()->json('data');
    expect($monthlyPayload['rendered']['total_column_label'])->toBe('TOTAL MONTHLY PAYMENTS')
        ->and($monthlyPayload['rendered']['promise_clause'])->toContain('buwan-buwan');

    $weeklyLoan = createEndorsedLoan($this->borrower, $this->branch, $this->loanOfficer, 'special', [
        'payment_frequency' => 'weekly',
    ]);
    $this->actingAs($this->manager)->postJson("/api/loans/{$weeklyLoan->id}/review", ['action' => 'approve'])->assertOk();
    $weeklyPayload = $this->actingAs($this->borrower)->getJson("/api/loans/{$weeklyLoan->id}/agreement")->assertOk()->json('data');
    expect($weeklyPayload['rendered']['total_column_label'])->toBe('TOTAL WEEKLY PAYMENTS')
        ->and($weeklyPayload['rendered']['promise_clause'])->toContain('tuwing isang linggo');
});
