<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Officer Seeder Email Configuration
    |--------------------------------------------------------------------------
    |
    | When `officer_email_domain` is set (for example `cooperative.example` on
    | production hosting), seeded officer accounts use `{role}@{domain}`.
    | When left unset or empty, local development and automated tests use
    | Gmail plus-addressing: `{officer_email_gmail_prefix}+{role}@gmail.com`.
    |
    */
    'member_gmail_forwarding_prefix' => env('MEMBER_GMAIL_FORWARDING_PREFIX'),

    'member_gmail_forwarding_exempt' => env('MEMBER_GMAIL_FORWARDING_EXEMPT'),

    'officer_email_domain' => env('SEED_OFFICER_EMAIL_DOMAIN') ?: null,

    'officer_email_gmail_prefix' => env('SEED_OFFICER_EMAIL_GMAIL_PREFIX') ?: 'cooperative-fixture',
];
