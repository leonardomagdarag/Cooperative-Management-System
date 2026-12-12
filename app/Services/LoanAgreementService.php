<?php

namespace App\Services;

use App\Models\Loan;
use App\Models\LoanAgreement;
use App\Models\User;
use App\Support\LoanAgreementTemplates;
use Carbon\Carbon;
use InvalidArgumentException;

class LoanAgreementService
{
    public const ELIGIBLE_STATUSES = ['approved', 'active', 'paid_off'];

    private const TAGALOG_MONTHS = [
        1 => 'Enero',
        2 => 'Pebrero',
        3 => 'Marso',
        4 => 'Abril',
        5 => 'Mayo',
        6 => 'Hunyo',
        7 => 'Hulyo',
        8 => 'Agosto',
        9 => 'Setyembre',
        10 => 'Oktubre',
        11 => 'Nobyembre',
        12 => 'Disyembre',
    ];

    public function isEligibleLoan(Loan $loan): bool
    {
        return in_array($loan->loan_status, self::ELIGIBLE_STATUSES, true);
    }

    /**
     * Create an immutable loan agreement snapshot for a newly approved loan.
     *
     * @param  array<string, mixed>  $deductionOverrides
     */
    public function generateForApprovedLoan(Loan $loan, ?User $actor = null, array $deductionOverrides = []): LoanAgreement
    {
        if (! $this->isEligibleLoan($loan)) {
            throw new InvalidArgumentException('Loan agreements are only available for approved, active, or paid-off loans.');
        }

        $existing = LoanAgreement::where('loan_id', $loan->id)->first();
        if ($existing) {
            return $existing;
        }

        $loan->loadMissing([
            'product',
            'user.personalData.address',
            'user.personalData.contact',
            'user.beneficiaries',
            'approvedBy.personalData',
            'reviewer.personalData',
        ]);

        $baseType = (string) ($loan->loan_type ?: $loan->product?->base_type ?: 'business');
        $templateSnapshot = LoanAgreementTemplates::sanitize(
            $loan->product?->agreement_template,
            $baseType,
            $loan->product?->name
        );

        $dataSnapshot = $this->buildDataSnapshot($loan, $templateSnapshot, $deductionOverrides);

        return LoanAgreement::firstOrCreate(
            ['loan_id' => $loan->id],
            [
                'agreement_number' => $this->formatAgreementNumber($loan),
                'loan_product_id' => $loan->product?->id,
                'template_snapshot' => $templateSnapshot,
                'data_snapshot' => $dataSnapshot,
                'generated_by' => $actor?->id ?? $loan->approved_by,
                'generated_at' => now(),
            ]
        );
    }

    /**
     * Compute default per-installment amounts from the loan product's agreement template for review UI.
     *
     * @return array<string, mixed>
     */
    public function previewInstallmentAmounts(Loan $loan): array
    {
        $loan->loadMissing('product');
        $baseType = (string) ($loan->loan_type ?: $loan->product?->base_type ?: 'business');
        $template = LoanAgreementTemplates::sanitize(
            $loan->product?->agreement_template,
            $baseType,
            $loan->product?->name
        );

        $breakdown = $this->computeInstallmentBreakdown($loan, $template);

        return [
            'principal_installment' => $breakdown['principal_installment'],
            'interest_installment' => $breakdown['interest_installment'],
            'savings' => $breakdown['savings_installment'],
            'insurance' => $breakdown['insurance_installment'],
            'share_capital' => $breakdown['share_capital_installment'],
            'total_payment' => $breakdown['total_payment'],
            'show_savings_column' => (bool) ($template['show_savings_column'] ?? true),
            'show_insurance_column' => (bool) ($template['show_insurance_column'] ?? false),
            'show_share_capital_column' => (bool) ($template['show_share_capital_column'] ?? false),
        ];
    }

    /**
     * Return an existing agreement snapshot or materialize one lazily for legacy approved loans.
     */
    public function ensureForLoan(Loan $loan, ?User $actor = null): LoanAgreement
    {
        $existing = LoanAgreement::where('loan_id', $loan->id)->first();
        if ($existing) {
            return $existing;
        }

        return $this->generateForApprovedLoan($loan, $actor);
    }

    /**
     * Build structured payload consumed by both the React Print Preview modal and DomPDF view.
     *
     * @return array<string, mixed>
     */
    public function renderViewData(LoanAgreement $agreement): array
    {
        $agreement->loadMissing(['loan.product']);

        $baseType = (string) ($agreement->loan?->loan_type ?: $agreement->loan?->product?->base_type ?: 'business');
        $template = LoanAgreementTemplates::sanitize(
            $agreement->template_snapshot,
            $baseType,
            $agreement->loan?->product?->name
        );

        $data = $agreement->data_snapshot ?? [];
        $principalInstallment = (float) ($data['principal_installment'] ?? 0);
        $interestInstallment = (float) ($data['interest_installment'] ?? 0);
        $insuranceInstallment = ! empty($template['show_insurance_column'])
            ? (float) ($data['insurance_installment'] ?? 0)
            : 0.0;
        $shareCapitalInstallment = ! empty($template['show_share_capital_column'])
            ? (float) ($data['share_capital_installment'] ?? 0)
            : 0.0;
        $savingsInstallment = ! empty($template['show_savings_column'])
            ? (float) ($data['savings_installment'] ?? 0)
            : 0.0;
        $totalPayment = array_key_exists('total_payment', $data) && $data['total_payment'] !== null
            ? (float) $data['total_payment']
            : round(
                $principalInstallment + $interestInstallment + $insuranceInstallment + $shareCapitalInstallment + $savingsInstallment,
                2
            );

        $normalizedData = array_merge($data, [
            'insurance_installment_formatted' => $data['insurance_installment_formatted'] ?? number_format($insuranceInstallment, 2),
            'share_capital_installment_formatted' => $data['share_capital_installment_formatted'] ?? number_format($shareCapitalInstallment, 2),
            'savings_installment_formatted' => $data['savings_installment_formatted'] ?? number_format($savingsInstallment, 2),
            'total_payment_formatted' => $data['total_payment_formatted'] ?? number_format($totalPayment, 2),
        ]);

        $replacements = $this->buildPlaceholderMap($normalizedData);

        $render = static fn (string $text): string => strtr($text, $replacements);

        $logoPath = public_path('images/Logo.png');
        $logoUrl = asset('images/Logo.png');

        return [
            'id' => $agreement->id,
            'agreement_number' => $agreement->agreement_number,
            'loan_id' => $agreement->loan_id,
            'loan_number' => $data['loan_number'] ?? $agreement->loan?->loan_number,
            'loan_type' => $data['loan_type'] ?? $baseType,
            'loan_status' => $agreement->loan?->loan_status,
            'generated_at' => $agreement->generated_at?->toIso8601String(),
            'logo_url' => $logoUrl,
            'logo_path' => is_file($logoPath) ? $logoPath : null,
            'template' => $template,
            'borrower' => [
                'name' => $data['member_name'] ?? '',
                'age' => $data['member_age'] ?? null,
                'address' => $data['member_address'] ?? null,
                'contact_no' => $data['member_contact'] ?? null,
                'spouse_name' => $data['spouse_name'] ?? null,
            ],
            'loan_details' => [
                'loan_amount' => (float) ($data['loan_amount'] ?? 0),
                'loan_amount_formatted' => $data['loan_amount_formatted'] ?? '0.00',
                'term_months' => (int) ($data['term_months'] ?? 0),
                'payment_frequency' => $data['payment_frequency'] ?? 'bi-weekly',
                'frequency_phrase' => $data['frequency_phrase'] ?? 'tuwing ikalawang linggo',
                'frequency_label' => $data['frequency_label'] ?? 'BI-WEEKLY',
                'principal_installment' => $principalInstallment,
                'principal_installment_formatted' => $data['principal_installment_formatted'] ?? number_format($principalInstallment, 2),
                'interest_installment' => $interestInstallment,
                'interest_installment_formatted' => $data['interest_installment_formatted'] ?? number_format($interestInstallment, 2),
                'insurance_installment' => $insuranceInstallment,
                'insurance_installment_formatted' => $normalizedData['insurance_installment_formatted'],
                'share_capital_installment' => $shareCapitalInstallment,
                'share_capital_installment_formatted' => $normalizedData['share_capital_installment_formatted'],
                'savings_installment' => $savingsInstallment,
                'savings_installment_formatted' => $normalizedData['savings_installment_formatted'],
                'total_payment' => $totalPayment,
                'total_payment_formatted' => $normalizedData['total_payment_formatted'],
            ],
            'approval' => [
                'approved_at' => $data['approved_at'] ?? null,
                'approval_day' => $data['approval_day'] ?? '____',
                'approval_month' => $data['approval_month'] ?? '________',
                'approval_year' => $data['approval_year'] ?? '____',
                'approver_name' => $data['approver_name'] ?: LoanAgreementTemplates::DEFAULT_GENERAL_MANAGER_FALLBACK,
                'reviewer_name' => $data['reviewer_name'] ?? null,
            ],
            'rendered' => [
                'header_cooperative' => $render((string) $template['header_cooperative']),
                'header_address' => $render((string) $template['header_address']),
                'title' => $render((string) $template['title']),
                'promise_clause' => $render((string) $template['promise_clause']),
                'total_column_label' => $render((string) $template['total_column_label']),
                'penalty_clause' => $render((string) $template['penalty_clause']),
                'signing_clause' => $render((string) $template['signing_clause']),
                'borrower_signature_label' => $render((string) $template['borrower_signature_label']),
                'witness_signature_label' => $render((string) $template['witness_signature_label']),
                'co_borrower_heading' => $render((string) $template['co_borrower_heading']),
                'co_borrower_clause' => $render((string) $template['co_borrower_clause']),
                'co_borrower_signature_label' => $render((string) $template['co_borrower_signature_label']),
                'approval_heading' => $render((string) $template['approval_heading']),
                'approval_clause' => $render((string) $template['approval_clause']),
                'general_manager_name' => $render((string) $template['general_manager_name']),
                'general_manager_title' => $render((string) $template['general_manager_title']),
            ],
        ];
    }

    /**
     * Collect snapshot data from the loan, borrower profile, beneficiaries, and approvers.
     *
     * @param  array<string, mixed>  $template
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function buildDataSnapshot(Loan $loan, array $template, array $overrides = []): array
    {
        $user = $loan->user;
        $personal = $user?->personalData;
        $address = $personal?->address;
        $contact = $personal?->contact;

        $memberName = $this->formatPersonName(
            $personal?->first_name,
            $personal?->mid_name,
            $personal?->last_name,
            $personal?->suffix
        ) ?? ($user?->name ?? '');

        $memberAge = $personal?->birth_date
            ? (string) Carbon::parse($personal->birth_date)->age
            : null;

        $addressParts = array_filter([
            $address?->street,
            $address?->barangay,
            $address?->city_municipality,
            $address?->province,
            $address?->zip_code,
        ], fn ($part) => filled($part));
        $memberAddress = $addressParts !== [] ? implode(', ', $addressParts) : null;

        $memberContact = filled($contact?->phone_no)
            ? (string) $contact->phone_no
            : (filled($user?->phone_number) ? (string) $user->phone_number : null);

        $spouse = $user?->beneficiaries
            ?->first(fn ($b) => strtolower(trim((string) $b->relationship)) === 'spouse');
        $spouseName = $spouse
            ? $this->formatPersonName($spouse->first_name, $spouse->mid_name, $spouse->last_name)
            : null;

        $term = max(1, (int) ($loan->term_months ?? 1));
        $breakdown = $this->computeInstallmentBreakdown($loan, $template, $overrides);

        $frequency = strtolower(trim((string) ($loan->payment_frequency ?: 'bi-weekly')));
        [$frequencyPhrase, $frequencyLabel] = $this->resolveFrequencyTexts($frequency);

        $approvedAt = $loan->approved_at ? Carbon::parse($loan->approved_at) : now();
        $approvalDay = $approvedAt->format('j');
        $approvalMonth = self::TAGALOG_MONTHS[(int) $approvedAt->format('n')] ?? $approvedAt->format('F');
        $approvalYear = $approvedAt->format('Y');

        $approverName = $this->resolveOfficerName($loan->approvedBy)
            ?? LoanAgreementTemplates::DEFAULT_GENERAL_MANAGER_FALLBACK;
        $reviewerName = $this->resolveOfficerName($loan->reviewer);

        return [
            'loan_number' => $loan->loan_number,
            'loan_type' => $loan->loan_type ?: ($loan->product?->base_type ?? 'business'),
            'member_name' => $memberName,
            'member_age' => $memberAge,
            'member_address' => $memberAddress,
            'member_contact' => $memberContact,
            'spouse_name' => $spouseName,
            'loan_amount' => (float) $loan->loan_amount,
            'loan_amount_formatted' => number_format((float) $loan->loan_amount, 2),
            'term_months' => $term,
            'payment_frequency' => $frequency,
            'frequency_phrase' => $frequencyPhrase,
            'frequency_label' => $frequencyLabel,
            'principal_installment' => $breakdown['principal_installment'],
            'principal_installment_formatted' => number_format($breakdown['principal_installment'], 2),
            'interest_installment' => $breakdown['interest_installment'],
            'interest_installment_formatted' => number_format($breakdown['interest_installment'], 2),
            'insurance_installment' => $breakdown['insurance_installment'],
            'insurance_installment_formatted' => number_format($breakdown['insurance_installment'], 2),
            'share_capital_installment' => $breakdown['share_capital_installment'],
            'share_capital_installment_formatted' => number_format($breakdown['share_capital_installment'], 2),
            'savings_installment' => $breakdown['savings_installment'],
            'savings_installment_formatted' => number_format($breakdown['savings_installment'], 2),
            'total_payment' => $breakdown['total_payment'],
            'total_payment_formatted' => number_format($breakdown['total_payment'], 2),
            'approved_at' => $approvedAt->toIso8601String(),
            'approval_day' => $approvalDay,
            'approval_month' => $approvalMonth,
            'approval_year' => $approvalYear,
            'approver_name' => $approverName,
            'reviewer_name' => $reviewerName,
        ];
    }

    /**
     * Compute principal, interest, deduction columns, and total payment per installment.
     *
     * @param  array<string, mixed>  $template
     * @param  array<string, mixed>  $overrides
     * @return array<string, float>
     */
    private function computeInstallmentBreakdown(Loan $loan, array $template, array $overrides = []): array
    {
        $term = max(1, (int) ($loan->term_months ?? 1));
        $principalCents = (int) round((float) $loan->loan_amount * 100);
        $payableCents = (int) round($loan->totalPayable() * 100);
        $interestCents = max(0, $payableCents - $principalCents);

        // Matches period-1 split logic in Loan::paymentSchedule().
        $principalInstallment = round(intdiv($principalCents, $term) / 100, 2);
        $interestInstallment = round(intdiv($interestCents, $term) / 100, 2);

        $insuranceInstallment = $this->resolveDeductionAmount(
            (bool) ($template['show_insurance_column'] ?? false),
            (string) ($template['insurance_mode'] ?? 'fixed'),
            (float) ($template['insurance_value'] ?? 0),
            (float) $loan->loan_amount,
            $overrides['insurance'] ?? null
        );

        $shareCapitalInstallment = $this->resolveDeductionAmount(
            (bool) ($template['show_share_capital_column'] ?? false),
            (string) ($template['share_capital_mode'] ?? 'fixed'),
            (float) ($template['share_capital_value'] ?? 0),
            (float) $loan->loan_amount,
            $overrides['share_capital'] ?? null
        );

        $savingsInstallment = $this->resolveDeductionAmount(
            (bool) ($template['show_savings_column'] ?? true),
            (string) ($template['savings_mode'] ?? 'fixed'),
            (float) ($template['savings_value'] ?? 0),
            (float) $loan->loan_amount,
            $overrides['savings'] ?? null
        );

        $totalPayment = round(
            $principalInstallment
            + $interestInstallment
            + $insuranceInstallment
            + $shareCapitalInstallment
            + $savingsInstallment,
            2
        );

        return [
            'principal_installment' => $principalInstallment,
            'interest_installment' => $interestInstallment,
            'insurance_installment' => $insuranceInstallment,
            'share_capital_installment' => $shareCapitalInstallment,
            'savings_installment' => $savingsInstallment,
            'total_payment' => $totalPayment,
        ];
    }

    private function resolveDeductionAmount(
        bool $columnVisible,
        string $mode,
        float $configuredValue,
        float $loanAmount,
        mixed $override = null
    ): float {
        if (! $columnVisible) {
            return 0.0;
        }

        if ($override !== null && $override !== '' && is_numeric($override)) {
            return max(0.0, round((float) $override, 2));
        }

        if ($mode === 'percent') {
            return max(0.0, round($loanAmount * ($configuredValue / 100), 2));
        }

        return max(0.0, round($configuredValue, 2));
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, string>
     */
    private function buildPlaceholderMap(array $data): array
    {
        return [
            '{{member_name}}' => (string) ($data['member_name'] ?? ''),
            '{{loan_number}}' => (string) ($data['loan_number'] ?? ''),
            '{{loan_amount}}' => (string) ($data['loan_amount_formatted'] ?? '0.00'),
            '{{term_months}}' => (string) ($data['term_months'] ?? ''),
            '{{frequency_phrase}}' => (string) ($data['frequency_phrase'] ?? 'tuwing ikalawang linggo'),
            '{{frequency_label}}' => (string) ($data['frequency_label'] ?? 'BI-WEEKLY'),
            '{{principal_installment}}' => (string) ($data['principal_installment_formatted'] ?? '0.00'),
            '{{interest_installment}}' => (string) ($data['interest_installment_formatted'] ?? '0.00'),
            '{{savings_installment}}' => (string) ($data['savings_installment_formatted'] ?? '0.00'),
            '{{insurance_installment}}' => (string) ($data['insurance_installment_formatted'] ?? '0.00'),
            '{{share_capital_installment}}' => (string) ($data['share_capital_installment_formatted'] ?? '0.00'),
            '{{total_payment}}' => (string) ($data['total_payment_formatted'] ?? '0.00'),
            '{{approval_day}}' => (string) ($data['approval_day'] ?? '____'),
            '{{approval_month}}' => (string) ($data['approval_month'] ?? '________'),
            '{{approval_year}}' => (string) ($data['approval_year'] ?? '____'),
            '{{approver_name}}' => (string) (($data['approver_name'] ?? '') ?: LoanAgreementTemplates::DEFAULT_GENERAL_MANAGER_FALLBACK),
            '{{reviewer_name}}' => (string) ($data['reviewer_name'] ?? ''),
            '{{guarantee_blank}}' => '____________________',
            '{{co_borrower_blank}}' => '__________________________ ',
            '{{relationship_blank}}' => '______________',
        ];
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function resolveFrequencyTexts(string $frequency): array
    {
        return match ($frequency) {
            'weekly' => ['tuwing isang linggo', 'WEEKLY'],
            'bi-weekly', 'biweekly' => ['tuwing ikalawang linggo', 'BI-WEEKLY'],
            'monthly' => ['buwan-buwan', 'MONTHLY'],
            'quarterly' => ['tuwing ikatlong buwan', 'QUARTERLY'],
            'annually', 'annual' => ['taon-taon', 'ANNUAL'],
            default => ['tuwing ikalawang linggo', strtoupper(str_replace('_', '-', $frequency ?: 'BI-WEEKLY'))],
        };
    }

    private function formatAgreementNumber(Loan $loan): string
    {
        $base = $loan->loan_number ?: sprintf('LOAN%06d', $loan->id);

        return substr('AGR-'.$base, 0, 32);
    }

    private function resolveOfficerName(?User $officer): ?string
    {
        if (! $officer) {
            return null;
        }

        $pd = $officer->personalData;
        $full = $this->formatPersonName($pd?->first_name, $pd?->mid_name, $pd?->last_name, $pd?->suffix);

        return $full ?: (filled($officer->name) ? trim((string) $officer->name) : null);
    }

    private function formatPersonName(?string $first, ?string $middle, ?string $last, ?string $suffix = null): ?string
    {
        $parts = array_filter([
            $first ? trim($first) : null,
            $middle ? trim($middle) : null,
            $last ? trim($last) : null,
            $suffix ? trim($suffix) : null,
        ], fn ($part) => filled($part));

        return $parts !== [] ? implode(' ', $parts) : null;
    }
}
