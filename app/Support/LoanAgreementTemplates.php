<?php

namespace App\Support;

class LoanAgreementTemplates
{
    public const COOPERATIVE_NAME = 'SETTLERS CREDIT COOPERATIVE';

    public const COOPERATIVE_ADDRESS = 'SUNLIFE LEARNING BUILDING, BLOCK 10 PHASE 4 SITE 3, BRGY. STO TOMAS, CALAUAN, LAGUNA';

    public const DEFAULT_GENERAL_MANAGER_FALLBACK = 'Desiree Gamo';

    /**
     * Canonical agreement template structure for a loan product base type.
     *
     * @return array<string, mixed>
     */
    public static function defaultFor(string $baseType, ?string $productName = null): array
    {
        $normalized = strtolower(trim($baseType));
        $isSpecial = $normalized === 'special';

        $defaultTitle = match ($normalized) {
            'business' => 'Business Loan Application',
            'special' => 'Special Loan Application',
            default => $productName ? trim($productName).' Agreement' : 'Loan Application Agreement',
        };

        if ($isSpecial) {
            return [
                'header_cooperative' => self::COOPERATIVE_NAME,
                'header_address' => self::COOPERATIVE_ADDRESS,
                'title' => $defaultTitle,
                'promise_clause' => 'Ako ay nangangako na bayaran ang aking pagkakautang {{frequency_phrase}} mula sa petsa ng loan release sa loob ng {{term_months}} na buwan, kasama ang aking paghuhulog ng savings ayon sa sumusunod na halaga:',
                'show_insurance_column' => false,
                'show_share_capital_column' => false,
                'show_savings_column' => true,
                'insurance_mode' => 'fixed',
                'insurance_value' => 0.0,
                'share_capital_mode' => 'fixed',
                'share_capital_value' => 0.0,
                'savings_mode' => 'fixed',
                'savings_value' => 0.0,
                'total_column_label' => 'TOTAL {{frequency_label}} PAYMENTS',
                'penalty_clause' => 'Sa sandaling hindi ko masunod ang kasunduang ito ay binibigyan ko ng karapatan ang kooperatiba na magpataw ng penalty na idadagdag sa aking pagkakautang maliban pa sa mga legal na aksiyon na maaaring gawin at igagarantiya ko ang aking {{guarantee_blank}}.',
                'signing_clause' => 'Bilang katunayan ito ay aking nilagdaan sa ika- {{approval_day}} ng Buwan ng {{approval_month}} sa Taong {{approval_year}},',
                'borrower_signature_label' => 'LAGDA NG UMUUTANG AT PETSA',
                'witness_signature_label' => 'LAGDA NG SAKSI AT PETSA',
                'include_co_borrower' => false,
                'co_borrower_heading' => 'KASUNDUAN SA CO-BORROWER',
                'co_borrower_clause' => '',
                'co_borrower_signature_label' => 'LAGDA NG CO-BORROWER AT PETSA',
                'approval_heading' => '',
                'approval_clause' => 'Bilang katunayan sa pag-apruba at pagpasok sa kasunduan ng SETTLERS CREDIT COOPERATIVE, ito ay nilagdaan sa ika- {{approval_day}} ng Buwan ng {{approval_month}} sa Taong {{approval_year}}, ng General Manager ng kooperatiba,',
                'general_manager_name' => '{{approver_name}}',
                'general_manager_title' => 'General Manager',
            ];
        }

        return [
            'header_cooperative' => self::COOPERATIVE_NAME,
            'header_address' => self::COOPERATIVE_ADDRESS,
            'title' => $defaultTitle,
            'promise_clause' => 'Ako ay nangangako na bayaran ang aking pagkakautang {{frequency_phrase}} mula sa petsa ng loan release sa loob ng {{term_months}} na buwan, kasama ang aking bayad sa insurance premium at ang aking paghuhulog ng share capital at savings ayon sa sumusunod na halaga:',
            'show_insurance_column' => true,
            'show_share_capital_column' => true,
            'show_savings_column' => true,
            'insurance_mode' => 'fixed',
            'insurance_value' => 0.0,
            'share_capital_mode' => 'fixed',
            'share_capital_value' => 0.0,
            'savings_mode' => 'fixed',
            'savings_value' => 0.0,
            'total_column_label' => 'TOTAL {{frequency_label}} PAYMENTS',
            'penalty_clause' => 'Sa sandaling hindi ko masunod ang kasunduang ito ay binibigyan ko ng karapatan ang kooperatiba na magpataw ng penalty na idadagdag sa aking pagkakautang maliban pa sa mga ligal na aksiyon na maaaring gawin.',
            'signing_clause' => 'Bilang katunayan ito ay aking nilagdaan sa ika- {{approval_day}} ng Buwan ng {{approval_month}} sa Taong {{approval_year}},',
            'borrower_signature_label' => 'LAGDA NG MIYEMBRO AT PETSA',
            'witness_signature_label' => 'LAGDA NG SAKSI AT PETSA',
            'include_co_borrower' => true,
            'co_borrower_heading' => 'KASUNDUAN SA CO-BORROWER',
            'co_borrower_clause' => 'Ako si {{co_borrower_blank}} na {{relationship_blank}} ng miyembrong borrower na nakapirma sa ilalim bilang co-borrower ay sumasang-ayon sa mga kasunduan sa halaga at termino nang pagbabayad ng utang at kusang loob na tinatanggap ang obligasyon sa utang na nakasaad, at nangangakong babayaran ito ayon sa mga nakasaad sa kasunduan.',
            'co_borrower_signature_label' => 'LAGDA NG CO-BORROWER AT PETSA',
            'approval_heading' => 'APPROVED BY:',
            'approval_clause' => '',
            'general_manager_name' => '{{approver_name}}',
            'general_manager_title' => 'General Manager',
        ];
    }

    /**
     * Merge partial or submitted template input with defaults, enforcing expected field types.
     *
     * @param  array<string, mixed>|null  $input
     * @return array<string, mixed>
     */
    public static function sanitize(?array $input, string $baseType, ?string $productName = null): array
    {
        $defaults = self::defaultFor($baseType, $productName);
        if (! is_array($input) || $input === []) {
            return $defaults;
        }

        $stringKeys = [
            'header_cooperative',
            'header_address',
            'title',
            'promise_clause',
            'total_column_label',
            'penalty_clause',
            'signing_clause',
            'borrower_signature_label',
            'witness_signature_label',
            'co_borrower_heading',
            'co_borrower_clause',
            'co_borrower_signature_label',
            'approval_heading',
            'approval_clause',
            'general_manager_name',
            'general_manager_title',
        ];

        $boolKeys = [
            'show_insurance_column',
            'show_share_capital_column',
            'show_savings_column',
            'include_co_borrower',
        ];

        $modeKeys = [
            'insurance_mode',
            'share_capital_mode',
            'savings_mode',
        ];

        $numericKeys = [
            'insurance_value',
            'share_capital_value',
            'savings_value',
        ];

        $result = $defaults;

        foreach ($stringKeys as $key) {
            if (array_key_exists($key, $input)) {
                $val = $input[$key];
                $result[$key] = is_string($val) ? trim($val) : (is_null($val) ? '' : trim((string) $val));
            }
        }

        foreach ($boolKeys as $key) {
            if (array_key_exists($key, $input)) {
                $result[$key] = filter_var($input[$key], FILTER_VALIDATE_BOOLEAN);
            }
        }

        foreach ($modeKeys as $key) {
            if (array_key_exists($key, $input)) {
                $mode = strtolower(trim((string) $input[$key]));
                $result[$key] = in_array($mode, ['fixed', 'percent'], true) ? $mode : 'fixed';
            }
        }

        foreach ($numericKeys as $key) {
            if (array_key_exists($key, $input)) {
                $num = is_numeric($input[$key]) ? (float) $input[$key] : 0.0;
                $result[$key] = max(0.0, round($num, 2));
            }
        }

        return $result;
    }

    /**
     * Supported template placeholders shown in the Admin template editor.
     *
     * @return array<int, array{token: string, description: string}>
     */
    public static function availablePlaceholders(): array
    {
        return [
            ['token' => '{{member_name}}', 'description' => 'Full name of the borrowing member'],
            ['token' => '{{loan_number}}', 'description' => 'Unique loan reference number (e.g. LOAN000001)'],
            ['token' => '{{loan_amount}}', 'description' => 'Formatted approved loan principal amount'],
            ['token' => '{{term_months}}', 'description' => 'Loan term in months'],
            ['token' => '{{frequency_phrase}}', 'description' => 'Payment cadence in Tagalog (e.g. tuwing ikalawang linggo)'],
            ['token' => '{{frequency_label}}', 'description' => 'Payment cadence label in English (e.g. BI-WEEKLY)'],
            ['token' => '{{principal_installment}}', 'description' => 'Per-installment principal amount'],
            ['token' => '{{interest_installment}}', 'description' => 'Per-installment interest amount'],
            ['token' => '{{savings_installment}}', 'description' => 'Per-installment savings contribution'],
            ['token' => '{{insurance_installment}}', 'description' => 'Per-installment insurance premium'],
            ['token' => '{{share_capital_installment}}', 'description' => 'Per-installment share capital contribution'],
            ['token' => '{{total_payment}}', 'description' => 'Total payment per installment'],
            ['token' => '{{approval_day}}', 'description' => 'Day of loan approval (01-31)'],
            ['token' => '{{approval_month}}', 'description' => 'Tagalog month name of loan approval'],
            ['token' => '{{approval_year}}', 'description' => 'Four-digit year of loan approval'],
            ['token' => '{{approver_name}}', 'description' => 'Approving General Manager / Chairman name'],
            ['token' => '{{reviewer_name}}', 'description' => 'Endorsing Loan Officer name'],
            ['token' => '{{guarantee_blank}}', 'description' => 'Blank line for collateral / guarantee'],
            ['token' => '{{co_borrower_blank}}', 'description' => 'Blank line for co-borrower name'],
            ['token' => '{{relationship_blank}}', 'description' => 'Blank line for co-borrower relationship'],
        ];
    }
}
