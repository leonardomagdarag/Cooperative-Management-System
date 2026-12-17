<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('loans', function (Blueprint $table) {
            $table->foreignId('assigned_loan_officer_id')
                ->nullable()
                ->after('reviewed_by')
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('assigned_by')
                ->nullable()
                ->after('assigned_loan_officer_id')
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('assigned_at')
                ->nullable()
                ->after('assigned_by');

            $table->index('assigned_loan_officer_id');
        });

        Schema::create('loan_background_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('loan_id')->unique()->constrained('loans')->cascadeOnDelete();
            $table->foreignId('conducted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->json('checklist');
            $table->boolean('interview_conducted')->default(false);
            $table->dateTime('interview_date')->nullable();
            $table->text('interview_notes')->nullable();
            $table->dateTime('residence_verified_at')->nullable();
            $table->string('recommendation', 40)->default('pending');
            $table->text('conditions')->nullable();
            $table->text('summary_notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();
        });

        Schema::create('loan_background_check_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('loan_background_check_id')->constrained('loan_background_checks')->cascadeOnDelete();
            $table->foreignId('loan_id')->constrained('loans')->cascadeOnDelete();
            $table->string('checklist_item_key', 80)->nullable();
            $table->string('caption', 255)->nullable();
            $table->string('original_name', 255);
            $table->string('storage_path', 255);
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['loan_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loan_background_check_documents');
        Schema::dropIfExists('loan_background_checks');

        Schema::table('loans', function (Blueprint $table) {
            $table->dropForeign(['assigned_loan_officer_id']);
            $table->dropForeign(['assigned_by']);
            $table->dropIndex(['assigned_loan_officer_id']);
            $table->dropColumn(['assigned_loan_officer_id', 'assigned_by', 'assigned_at']);
        });
    }
};
