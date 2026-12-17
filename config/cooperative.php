<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Cooperative Identity & Branding
    |--------------------------------------------------------------------------
    |
    | Central branding defaults for the unbranded Cooperative Management
    | System. Override any key in `.env` for a specific deployment.
    |
    */
    'name' => env('COOP_NAME') ?: (env('APP_NAME') ?: 'Cooperative Management System'),

    'short_name' => env('COOP_SHORT_NAME') ?: 'Cooperative',

    'tagline' => env('COOP_TAGLINE') ?: 'Credit Cooperative',

    'sms_prefix' => env('COOP_SMS_PREFIX') ?: 'Cooperative',

    'email' => env('COOP_CONTACT_EMAIL') ?: 'info@cooperative.example',

    'support_email' => env('COOP_SUPPORT_EMAIL') ?: 'support@cooperative.example',

    'phone' => env('COOP_CONTACT_PHONE') ?: '0900 000 0000',

    'address' => env('COOP_ADDRESS') ?: '123 Cooperative Avenue, Main City',

    'logo_url' => env('COOP_LOGO_URL') ?: '/images/Logo.png',
];
