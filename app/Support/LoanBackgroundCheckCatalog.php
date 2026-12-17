<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

final class LoanBackgroundCheckCatalog
{
    public const STATUSES = [
        'pending',
        'verified',
        'failed',
        'not_applicable',
    ];

    public const RECOMMENDATIONS = [
        'pending',
        'recommended',
        'recommended_with_conditions',
        'not_recommended',
    ];

    /**
     * Canonical background check checklist items for loan credit investigation (CI).
     *
     * @return list<array{key: string, label: string, category: string, required: bool, description: string}>
     */
    public static function definitions(bool $hasCoMakers = false): array
    {
        return [
            [
                'key' => 'declared_address_verified',
                'label' => 'Declared Address Verified',
                'category' => 'residence',
                'required' => true,
                'description' => 'Confirmed applicant currently resides at their declared residential address.',
            ],
            [
                'key' => 'identity_verified',
                'label' => 'Identity & Government IDs Verified',
                'category' => 'identity',
                'required' => true,
                'description' => 'Verified applicant identity against valid government-issued IDs.',
            ],
            [
                'key' => 'income_source_verified',
                'label' => 'Source of Income / Employment Verified',
                'category' => 'income',
                'required' => true,
                'description' => 'Verified declared employment, business, or livelihood source is genuine and active.',
            ],
            [
                'key' => 'repayment_capacity_verified',
                'label' => 'Repayment Capacity Checked',
                'category' => 'financial',
                'required' => true,
                'description' => 'Assessed monthly income, existing loans, and obligations against requested amortization.',
            ],
            [
                'key' => 'character_community_check',
                'label' => 'Character & Community Reference Check',
                'category' => 'character',
                'required' => true,
                'description' => 'Confirmed good standing and positive character feedback from neighbors or references.',
            ],
            [
                'key' => 'interview_conducted',
                'label' => 'Applicant Interview Conducted',
                'category' => 'interview',
                'required' => true,
                'description' => 'Completed face-to-face or scheduled interview with the loan applicant.',
            ],
            [
                'key' => 'co_maker_verified',
                'label' => 'Co-Maker Verification',
                'category' => 'co_makers',
                'required' => $hasCoMakers,
                'description' => 'Confirmed declared co-makers are aware of and accept their co-maker obligation.',
            ],
            [
                'key' => 'loan_purpose_verified',
                'label' => 'Loan Purpose & Supporting Documents Verified',
                'category' => 'documents',
                'required' => true,
                'description' => 'Confirmed stated loan purpose and supporting documents are credible and consistent.',
            ],
        ];
    }

    /**
     * @return list<array{key: string, label: string, category: string, required: bool, description: string, status: string, remarks: string}>
     */
    public static function defaultChecklist(bool $hasCoMakers = false): array
    {
        return array_map(function (array $item): array {
            return $item + [
                'status' => $item['required'] ? 'pending' : 'not_applicable',
                'remarks' => '',
            ];
        }, self::definitions($hasCoMakers));
    }

    /**
     * Normalize submitted checklist entries against canonical definitions.
     *
     * @param  array<int, array<string, mixed>>  $submitted
     * @return list<array{key: string, label: string, category: string, required: bool, description: string, status: string, remarks: string}>
     */
    public static function normalizeChecklist(array $submitted, bool $hasCoMakers = false): array
    {
        $byKey = [];
        foreach ($submitted as $item) {
            if (is_array($item) && isset($item['key']) && is_string($item['key'])) {
                $byKey[$item['key']] = $item;
            }
        }

        $normalized = [];
        $errors = [];

        foreach (self::definitions($hasCoMakers) as $def) {
            $entry = $byKey[$def['key']] ?? null;
            $status = is_array($entry) && isset($entry['status'])
                ? (string) $entry['status']
                : ($def['required'] ? 'pending' : 'not_applicable');

            if (! in_array($status, self::STATUSES, true)) {
                $errors["checklist.{$def['key']}"] = ["Invalid status for {$def['label']}."];
                $status = 'pending';
            }

            if ($def['required'] && $status === 'not_applicable') {
                $errors["checklist.{$def['key']}"] = ["{$def['label']} is required and cannot be marked Not Applicable."];
            }

            $remarks = is_array($entry) && isset($entry['remarks'])
                ? mb_substr(trim((string) $entry['remarks']), 0, 500)
                : '';

            $normalized[] = $def + [
                'status' => $status,
                'remarks' => $remarks,
            ];
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        return $normalized;
    }

    /**
     * Normalize stored checklist rows for display without throwing validation exceptions
     * (for instance, if co-makers were added after an earlier draft).
     *
     * @param  array<int, array<string, mixed>>|null  $stored
     * @return list<array{key: string, label: string, category: string, required: bool, description: string, status: string, remarks: string}>
     */
    public static function hydrateChecklist(?array $stored, bool $hasCoMakers = false): array
    {
        if (! is_array($stored) || $stored === []) {
            return self::defaultChecklist($hasCoMakers);
        }

        $byKey = [];
        foreach ($stored as $item) {
            if (is_array($item) && isset($item['key']) && is_string($item['key'])) {
                $byKey[$item['key']] = $item;
            }
        }

        return array_map(function (array $def) use ($byKey): array {
            $entry = $byKey[$def['key']] ?? null;
            $status = is_array($entry) && isset($entry['status']) && in_array($entry['status'], self::STATUSES, true)
                ? (string) $entry['status']
                : ($def['required'] ? 'pending' : 'not_applicable');

            if ($def['required'] && $status === 'not_applicable') {
                $status = 'pending';
            }

            $remarks = is_array($entry) && isset($entry['remarks'])
                ? mb_substr(trim((string) $entry['remarks']), 0, 500)
                : '';

            return $def + [
                'status' => $status,
                'remarks' => $remarks,
            ];
        }, self::definitions($hasCoMakers));
    }

    /**
     * Determine what blocks a Loan Officer from marking the application "For Approval".
     *
     * @param  array<int, array<string, mixed>>  $checklist
     * @return list<string>
     */
    public static function endorsementBlockers(
        array $checklist,
        ?string $recommendation,
        ?string $conditions,
        bool $hasCoMakers = false
    ): array {
        $items = self::hydrateChecklist($checklist, $hasCoMakers);
        $blockers = [];
        $hasFailedItem = false;

        foreach ($items as $item) {
            if ($item['required'] && in_array($item['status'], ['pending', 'not_applicable'], true)) {
                $blockers[] = "{$item['label']} must be checked before marking for approval.";
            } elseif (! $item['required'] && $item['status'] === 'pending') {
                $blockers[] = "{$item['label']} must be completed or marked Not Applicable.";
            }

            if ($item['status'] === 'failed') {
                $hasFailedItem = true;
                if (trim((string) $item['remarks']) === '') {
                    $blockers[] = "{$item['label']} is marked failed and requires remarks.";
                }
            }
        }

        $resolvedRecommendation = $recommendation ?: 'pending';
        if (! in_array($resolvedRecommendation, ['recommended', 'recommended_with_conditions'], true)) {
            $blockers[] = "Select 'Recommended' or 'Recommended with Conditions' before marking for approval.";
        }

        if ($hasFailedItem && $resolvedRecommendation !== 'recommended_with_conditions') {
            $blockers[] = "Applications with failed checks must be marked 'Recommended with Conditions' with explicit conditions, or rejected.";
        }

        if ($resolvedRecommendation === 'recommended_with_conditions' && mb_strlen(trim((string) $conditions)) < 10) {
            $blockers[] = 'Conditions (at least 10 characters) are required when recommending with conditions.';
        }

        return array_values(array_unique($blockers));
    }

    /**
     * Build summary counts and readiness metadata for a background check.
     *
     * @param  array<int, array<string, mixed>>|null  $checklist
     * @return array{total: int, total_required: int, verified_count: int, failed_count: int, pending_count: int, na_count: int, recommendation: string, is_complete: bool, blockers: list<string>, is_locked: bool}
     */
    public static function summarize(
        ?array $checklist,
        ?string $recommendation = null,
        ?string $conditions = null,
        bool $hasCoMakers = false,
        bool $isLocked = false
    ): array {
        $items = self::hydrateChecklist($checklist, $hasCoMakers);
        $total = count($items);
        $totalRequired = 0;
        $verifiedCount = 0;
        $failedCount = 0;
        $pendingCount = 0;
        $naCount = 0;

        foreach ($items as $item) {
            if ($item['required']) {
                $totalRequired++;
            }
            match ($item['status']) {
                'verified' => $verifiedCount++,
                'failed' => $failedCount++,
                'not_applicable' => $naCount++,
                default => $pendingCount++,
            };
        }

        $resolvedRecommendation = $recommendation && in_array($recommendation, self::RECOMMENDATIONS, true)
            ? $recommendation
            : 'pending';
        $blockers = self::endorsementBlockers($items, $resolvedRecommendation, $conditions, $hasCoMakers);

        return [
            'total' => $total,
            'total_required' => $totalRequired,
            'verified_count' => $verifiedCount,
            'failed_count' => $failedCount,
            'pending_count' => $pendingCount,
            'na_count' => $naCount,
            'recommendation' => $resolvedRecommendation,
            'is_complete' => $blockers === [],
            'blockers' => $blockers,
            'is_locked' => $isLocked,
        ];
    }
}
