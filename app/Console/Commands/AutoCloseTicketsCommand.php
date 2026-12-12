<?php

namespace App\Console\Commands;

use App\Services\TicketAutoCloseService;
use Illuminate\Console\Command;

class AutoCloseTicketsCommand extends Command
{
    protected $signature = 'tickets:auto-close
                            {--dry-run : List eligible tickets without closing them}';

    protected $description = 'Automatically close assigned support tickets waiting on a requester reply beyond the configured inactivity threshold.';

    public function handle(TicketAutoCloseService $service): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $result = $service->run($dryRun);

        if (! $result['enabled']) {
            $this->info('Ticket auto-close is currently disabled.');

            return self::SUCCESS;
        }

        $verb = $dryRun ? 'Would close' : 'Closed';
        $this->info("{$verb} {$result['closed']} ticket(s) (checked {$result['checked']}, threshold {$result['hours']}h).");

        return self::SUCCESS;
    }
}
