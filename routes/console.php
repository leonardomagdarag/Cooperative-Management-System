<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Schedule notification checks daily at 8 AM
Schedule::command('notifications:check-loan-due')
    ->dailyAt('08:00')
    ->description('Check for loans due soon and send notifications');

// Schedule cleanup of old notifications daily at midnight
Schedule::command('notifications:cleanup')
    ->daily()
    ->description('Cleanup old read notifications and expired notifications');

// Schedule cleanup of old activity logs daily at midnight
Schedule::command('activitylog:clean --force')
    ->daily()
    ->description('Cleanup old activity log records based on retention policy');

// Backups: the ping command acts as the deciding agent. It reads the per-tier
// cron expressions from the database (SystemSetting) and only runs what is due.
// If the host has no cron (e.g. shared hosting), point a cron at /backup/ping
// instead — see docs/BACKUPS.md.
Schedule::command('backup:ping')
    ->everyMinute()
    ->withoutOverlapping()
    ->description('Run scheduled backups that are due');

Schedule::command('backup:notify-admin')
    ->everyMinute()
    ->withoutOverlapping()
    ->description('Notify administrators about backup downloads and storage capacity');

// Run the expensive restore drill outside the minute-long scheduler tick.
// It is opt-in until a disposable database and restricted account are configured.
Schedule::command('backup:verify-restore')
    ->weeklyOn(0, '04:00')
    ->when(fn () => filled(config('database.connections.restore_verification.database'))
        && filled(config('database.connections.restore_verification.username'))
        && filled(config('database.connections.restore_verification.password')))
    ->withoutOverlapping(180)
    ->runInBackground()
    ->description('Verify the latest complete daily backup in an isolated database');

// Credit member interest on the configured cadence. Like backup:ping, this
// command decides what is due and only dispatches the work; the actual
// crediting runs as a queue job so it is drained by the worker tick below.
Schedule::command('interest:accrue')
    ->everyMinute()
    ->withoutOverlapping()
    ->description('Credit any member interest that is due');

// Recover missed callbacks and abandoned manual status checks without doing
// network requests inside the scheduler tick.
Schedule::command('payments:reconcile-xendit')
    ->everyFiveMinutes()
    ->withoutOverlapping()
    ->description('Reconcile pending Xendit payments');

// Auto-close assigned support tickets waiting on requester response beyond the
// admin-configured inactivity threshold (default 24 hours).
Schedule::command('tickets:auto-close')
    ->everyFifteenMinutes()
    ->withoutOverlapping()
    ->description('Auto-close inactive assigned support tickets');

// Shared hosting (Namecheap) has no persistent queue worker, so drain the
// queue on every scheduler tick instead. `--stop-when-empty` exits as soon as
// the queue is drained. `--max-time` keeps the run inside the 60s window so it
// cannot outlive the tick, and `--timeout` stops a single stuck job from
// burning the whole window. All four queues are named explicitly because a
// bare `queue:work` only drains `default` — OTP/email jobs sit on `emails` and
// payment checks on `payments` and backup jobs on `backups`.
// Declared last so it runs after the commands above that dispatch jobs.
Schedule::command('queue:work --queue=default,emails,payments,backups --stop-when-empty --max-time=50 --sleep=1 --tries=3 --timeout=45')
    ->everyMinute()
    ->withoutOverlapping()
    ->appendOutputTo(storage_path('logs/queue-worker.log'))
    ->description('Drain the pending queue jobs (default, emails, payments, backups)');
