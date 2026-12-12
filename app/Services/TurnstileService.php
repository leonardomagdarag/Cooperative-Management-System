<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class TurnstileService
{
    public function verify(?string $token, ?string $remoteIp = null): bool
    {
        if (! $token) {
            return false;
        }

        $secret = config('services.turnstile.secret_key');

        if (! $secret) {
            Log::warning('Turnstile secret key is not configured in services.turnstile.secret_key.');

            return false;
        }

        $caBundle = config('services.turnstile.ca_bundle');
        $normalizedCa = strtolower(trim((string) $caBundle));
        $verify = match (true) {
            $caBundle === null, is_bool($caBundle) && $caBundle, in_array($normalizedCa, ['', 'true', '1'], true) => true,
            in_array($normalizedCa, ['false', '0'], true) => false,
            default => $caBundle,
        };

        try {
            $response = Http::withOptions(['verify' => $verify])
                ->timeout(10)
                ->asForm()
                ->post('https://challenges.cloudflare.com/turnstile/v0/siteverify', [
                    'secret' => $secret,
                    'response' => $token,
                    'remoteip' => $remoteIp,
                ]);
        } catch (Throwable $e) {
            Log::warning('Turnstile verification request failed.', [
                'error' => $e->getMessage(),
            ]);

            return false;
        }

        if (! $response->ok()) {
            Log::warning('Turnstile verification returned non-OK HTTP status.', [
                'status' => $response->status(),
            ]);

            return false;
        }

        $payload = $response->json();
        $success = (bool) data_get($payload, 'success', false);
        if (! $success) {
            Log::warning('Turnstile verification rejected token.', [
                'error_codes' => data_get($payload, 'error-codes', []),
            ]);
        }

        return $success;
    }
}
