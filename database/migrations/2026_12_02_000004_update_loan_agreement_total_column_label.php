<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $products = DB::table('loan_products')->select(['id', 'agreement_template'])->get();
        foreach ($products as $product) {
            if (! $product->agreement_template) {
                continue;
            }
            $tpl = json_decode((string) $product->agreement_template, true);
            if (is_array($tpl) && ($tpl['total_column_label'] ?? null) === 'TOTAL BI-WEEKLY PAYMENTS') {
                $tpl['total_column_label'] = 'TOTAL {{frequency_label}} PAYMENTS';
                DB::table('loan_products')
                    ->where('id', $product->id)
                    ->update(['agreement_template' => json_encode($tpl, JSON_UNESCAPED_UNICODE)]);
            }
        }

        $agreements = DB::table('loan_agreements')->select(['id', 'template_snapshot'])->get();
        foreach ($agreements as $agreement) {
            $tpl = json_decode((string) $agreement->template_snapshot, true);
            if (is_array($tpl) && ($tpl['total_column_label'] ?? null) === 'TOTAL BI-WEEKLY PAYMENTS') {
                $tpl['total_column_label'] = 'TOTAL {{frequency_label}} PAYMENTS';
                DB::table('loan_agreements')
                    ->where('id', $agreement->id)
                    ->update(['template_snapshot' => json_encode($tpl, JSON_UNESCAPED_UNICODE)]);
            }
        }
    }

    public function down(): void
    {
        $products = DB::table('loan_products')->select(['id', 'agreement_template'])->get();
        foreach ($products as $product) {
            if (! $product->agreement_template) {
                continue;
            }
            $tpl = json_decode((string) $product->agreement_template, true);
            if (is_array($tpl) && ($tpl['total_column_label'] ?? null) === 'TOTAL {{frequency_label}} PAYMENTS') {
                $tpl['total_column_label'] = 'TOTAL BI-WEEKLY PAYMENTS';
                DB::table('loan_products')
                    ->where('id', $product->id)
                    ->update(['agreement_template' => json_encode($tpl, JSON_UNESCAPED_UNICODE)]);
            }
        }

        $agreements = DB::table('loan_agreements')->select(['id', 'template_snapshot'])->get();
        foreach ($agreements as $agreement) {
            $tpl = json_decode((string) $agreement->template_snapshot, true);
            if (is_array($tpl) && ($tpl['total_column_label'] ?? null) === 'TOTAL {{frequency_label}} PAYMENTS') {
                $tpl['total_column_label'] = 'TOTAL BI-WEEKLY PAYMENTS';
                DB::table('loan_agreements')
                    ->where('id', $agreement->id)
                    ->update(['template_snapshot' => json_encode($tpl, JSON_UNESCAPED_UNICODE)]);
            }
        }
    }
};
