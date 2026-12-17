<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add `Manager` to the `personal_data.title` enum so officer titles match
     * PersonFieldRules::TITLES in both MySQL and SQLite.
     */
    public function up(): void
    {
        Schema::table('personal_data', function (Blueprint $table) {
            $table->enum('title', [
                'Chairman',
                'Vice Chairman',
                'Secretary',
                'Treasurer',
                'Manager',
                'Loan Officer',
                'Accountant',
                'Member',
            ])->default('Member')->change();
        });
    }

    public function down(): void
    {
        Schema::table('personal_data', function (Blueprint $table) {
            $table->enum('title', [
                'Chairman',
                'Vice Chairman',
                'Secretary',
                'Treasurer',
                'Loan Officer',
                'Accountant',
                'Member',
            ])->default('Member')->change();
        });
    }
};
