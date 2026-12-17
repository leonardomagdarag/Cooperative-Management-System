<?php

namespace App\Console\Commands;

use App\Services\BackupService;
use Illuminate\Console\Command;

class BackupVerifyRestoreCommand extends Command
{
    protected $signature = 'backup:verify-restore
        {--archive= : Local daily archive path; defaults to the latest dated daily archive}
        {--fresh : Create a new daily (db + files) backup first and verify it}';

    protected $description = 'Restore a complete backup into a dedicated disposable MySQL database and inspect its files';

    public function handle(BackupService $backups): int
    {
        $archive = $this->option('archive');
        $createFresh = (bool) $this->option('fresh') && $archive === null;

        $result = $backups->verifyRestore($archive, $createFresh);

        if ($result['status'] === 'passed') {
            $this->info($result['message']);

            return self::SUCCESS;
        }

        $this->error('Restore drill failed: '.$result['message']);

        return self::FAILURE;
    }
}
