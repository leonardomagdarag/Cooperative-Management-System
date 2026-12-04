<?php

namespace Database\Seeders\Support;

use App\Models\User;

final class SeedAccountEmails
{
    public static function officer(string $role): string
    {
        $normalizedRole = strtolower(trim($role));
        $domain = trim((string) config('seeders.officer_email_domain', ''));

        if ($domain !== '') {
            return User::normalizeEmail("{$normalizedRole}@{$domain}");
        }

        $prefix = trim((string) config('seeders.officer_email_gmail_prefix', 'cooperative-fixture'));

        return User::normalizeEmail("{$prefix}+{$normalizedRole}@gmail.com");
    }
}
