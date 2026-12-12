<?php

use App\Support\LoanAgreementTemplates;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('loan_products', function (Blueprint $table) {
            $table->json('agreement_template')->nullable()->after('sort_order');
        });

        Schema::create('loan_agreements', function (Blueprint $table) {
            $table->id();
            $table->string('agreement_number', 32)->unique();
            $table->foreignId('loan_id')->unique()->constrained('loans')->cascadeOnDelete();
            $table->foreignId('loan_product_id')->nullable()->constrained('loan_products')->nullOnDelete();
            $table->json('template_snapshot');
            $table->json('data_snapshot');
            $table->foreignId('generated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('generated_at');
            $table->timestamps();
        });

        // Backfill default agreement templates onto existing active/legacy loan product rows.
        $products = DB::table('loan_products')->select(['id', 'base_type', 'name', 'agreement_template'])->get();
        foreach ($products as $product) {
            if ($product->agreement_template === null) {
                DB::table('loan_products')
                    ->where('id', $product->id)
                    ->update([
                        'agreement_template' => json_encode(
                            LoanAgreementTemplates::defaultFor((string) $product->base_type, (string) $product->name),
                            JSON_UNESCAPED_UNICODE
                        ),
                    ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_agreements');

        Schema::table('loan_products', function (Blueprint $table) {
            $table->dropColumn('agreement_template');
        });
    }
};
