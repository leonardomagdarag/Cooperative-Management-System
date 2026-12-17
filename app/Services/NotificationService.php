<?php

namespace App\Services;

use App\Jobs\SendAnnouncementEmailJob;
use App\Jobs\SendEmailJob;
use App\Jobs\SendSecurityAlertJob;
use App\Jobs\SendSmsJob;
use App\Mail\EmailVerificationMail;
use App\Mail\LoanDueNotification;
use App\Mail\LoanLifecycleNotification;
use App\Mail\LoanStatusNotification;
use App\Mail\MemberApplicationStatusMail;
use App\Mail\MemberPasswordSetupMail;
use App\Mail\WithdrawalStatusNotification;
use App\Models\Announcement;
use App\Models\Loan;
use App\Models\Notification;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Models\Transaction;
use App\Models\User;
use App\Support\BranchScope;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Spatie\Permission\Exceptions\RoleDoesNotExist;
use Throwable;

class NotificationService
{
    private function resolveUserDashboardUrl(User $user): string
    {
        return $this->routeIfExists('dashboard', '/dashboard');
    }

    private function routeIfExists(string $routeName, string $fallback, array $parameters = []): string
    {
        return Route::has($routeName) ? route($routeName, $parameters) : $fallback;
    }

    /**
     * Safely dispatch an email job with sync fallback.
     */
    private function safeSendEmail(string $toEmail, $mailable, string $tag = 'email.sent'): void
    {
        if (! $toEmail) {
            return;
        }

        if (config('mail.default') === 'log') {
            // Nothing is delivered with the log mailer, so surface enough to
            // keep the flow usable during development (e.g. the verification URL).
            $detail = $mailable instanceof EmailVerificationMail
                ? $mailable->verificationUrl
                : ($mailable instanceof MemberPasswordSetupMail ? $mailable->setupUrl : get_class($mailable));
            Log::info("Email ({$tag}) for {$toEmail}: {$detail}");

            return;
        }

        try {
            SendEmailJob::dispatch($toEmail, $mailable, $tag);
        } catch (Throwable $e) {
            Log::warning("Failed to dispatch email job, falling back to sync: {$e->getMessage()}");
            try {
                Mail::to(User::forwardGmailRecipient($toEmail))->send($mailable);
            } catch (Throwable $e2) {
                Log::error("Sync email fallback also failed for {$toEmail}: {$e2->getMessage()}");
                app(AuditLogService::class)->log(
                    'email.failed',
                    "Both async and sync email failed for {$toEmail}: {$e2->getMessage()}",
                    'email', null, null,
                    ['to' => $toEmail, 'mailable' => get_class($mailable)]
                );
            }
        }
    }

    /**
     * Create a notification for a user
     */
    public function create(
        User $user,
        string $type,
        string $title,
        string $message,
        string $priority = 'normal',
        ?string $actionUrl = null,
        $relatedModel = null,
        ?\DateTime $expiresAt = null
    ): Notification {
        $data = [
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'priority' => $priority,
            'action_url' => $actionUrl,
            'expires_at' => $expiresAt,
        ];

        if ($relatedModel) {
            $data['related_id'] = $relatedModel->id;
            $data['related_type'] = get_class($relatedModel);
        }

        return Notification::create($data);
    }

    /**
     * Create notification for multiple users
     */
    public function createForUsers(
        Collection $users,
        string $type,
        string $title,
        string $message,
        string $priority = 'normal',
        ?string $actionUrl = null,
        $relatedModel = null,
        ?\DateTime $expiresAt = null
    ): void {
        foreach ($users as $user) {
            $this->create($user, $type, $title, $message, $priority, $actionUrl, $relatedModel, $expiresAt);
        }
    }

    /**
     * Create announcement notification for all users
     */
    public function notifyNewAnnouncement(Announcement $announcement, bool $sendEmail = true): void
    {
        $visibility = (array) ($announcement->visibility ?? ['members']);

        if (in_array('everyone', $visibility, true)) {
            $users = User::all();
        } else {
            $userIds = collect();

            if (in_array('members', $visibility, true)) {
                $userIds = $userIds->merge(User::role('member')->pluck('id'));
            }

            if (in_array('officers', $visibility, true)) {
                $officerRoles = ['admin', 'chairman', 'manager', 'accountant', 'loan', 'developer'];
                $userIds = $userIds->merge(User::role($officerRoles)->pluck('id'));
            }

            if ($userIds->isEmpty()) {
                return;
            }

            $users = User::whereIn('id', $userIds->unique())->get();
        }

        $this->createForUsers(
            $users,
            'announcement',
            'New Announcement: '.$announcement->title,
            substr($announcement->content, 0, 100).'...',
            'normal',
            '/news',
            $announcement
        );

        if ($sendEmail && config('mail.default') !== 'log') {
            $userIds = $users->filter(fn ($u) => $u->email)->pluck('id')->toArray();
            if (! empty($userIds)) {
                try {
                    $batch = Bus::batch(
                        array_map(
                            fn ($userId) => new SendAnnouncementEmailJob($announcement, $userId),
                            $userIds
                        )
                    )->name('announcement-emails')->dispatch();

                    Log::info("Announcement email batch dispatched for {$batch->totalJobs} users");
                } catch (Throwable $e) {
                    Log::error("Failed to dispatch announcement email batch: {$e->getMessage()}");
                }
            }
        }
    }

    /**
     * Create loan due notifications (7, 3, 1 day before)
     */
    public function notifyLoanDue(Loan $loan, int $daysRemaining, bool $sendEmail = true): void
    {
        $priority = match ($daysRemaining) {
            1 => 'urgent',
            3 => 'high',
            default => 'normal',
        };

        $this->create(
            $loan->user,
            'loan_due',
            'Loan Payment Due Soon',
            'Your loan payment of ₱'.number_format($loan->loan_amount, 2)." is due in {$daysRemaining} day(s).",
            $priority,
            $this->resolveUserDashboardUrl($loan->user),
            $loan
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $loan->user->email,
                new LoanDueNotification($loan, $daysRemaining, false)
            );
        }
    }

    /**
     * Create loan overdue notification
     */
    public function notifyLoanOverdue(Loan $loan, bool $sendEmail = true): void
    {
        $this->create(
            $loan->user,
            'loan_due',
            'Loan Payment Overdue',
            'Your loan payment is now overdue. Please settle your payment as soon as possible.',
            'urgent',
            $this->resolveUserDashboardUrl($loan->user),
            $loan
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $loan->user->email,
                new LoanDueNotification($loan, 0, true)
            );
        }
    }

    /**
     * Create loan approved notification
     */
    public function notifyLoanApproved(Loan $loan, bool $sendEmail = true): void
    {
        $this->create(
            $loan->user,
            'loan_approved',
            'Loan Application Approved',
            'Congratulations! Your loan application for ₱'.number_format($loan->loan_amount, 2).' has been approved.',
            'high',
            $this->resolveUserDashboardUrl($loan->user),
            $loan
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $loan->user->email,
                new LoanStatusNotification($loan, 'approved')
            );
        }
    }

    /**
     * Create loan rejected notification
     */
    public function notifyLoanRejected(Loan $loan, string $reason = '', bool $sendEmail = true): void
    {
        $message = 'Your loan application has been rejected.';
        if ($reason) {
            $message .= ' Reason: '.$reason;
        }

        $this->create(
            $loan->user,
            'loan_rejected',
            'Loan Application Rejected',
            $message,
            'high',
            $this->resolveUserDashboardUrl($loan->user),
            $loan
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $loan->user->email,
                new LoanStatusNotification($loan, 'rejected', $reason)
            );
        }
    }

    /**
     * Create loan payment received notification
     */
    public function notifyLoanPayment(Loan $loan, float $amount): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Payment Received',
            'Your payment of ₱'.number_format($amount, 2).' has been received.',
            'normal',
            'loan_payment',
        );
    }

    /**
     * Create withdrawal approved notification
     */
    public function notifyWithdrawalApproved(Transaction $withdrawal, bool $sendEmail = true): void
    {
        $feeMessage = (float) $withdrawal->fee_amount > 0
            ? ' A fee of ₱'.number_format((float) $withdrawal->fee_amount, 2).' was also deducted, for a total account deduction of ₱'.number_format((float) $withdrawal->amount + (float) $withdrawal->fee_amount, 2).'.'
            : '';
        $this->create(
            $withdrawal->user,
            'general',
            'Withdrawal Request Approved',
            'Your withdrawal request for ₱'.number_format($withdrawal->amount, 2).' has been approved and processed.'.$feeMessage,
            'high',
            $this->resolveUserDashboardUrl($withdrawal->user),
            $withdrawal
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $withdrawal->user->email,
                new WithdrawalStatusNotification($withdrawal, 'approved')
            );
        }
    }

    /**
     * Create withdrawal rejected notification
     */
    public function notifyWithdrawalRejected(Transaction $withdrawal, string $reason = '', bool $sendEmail = true): void
    {
        $message = 'Your withdrawal request for ₱'.number_format($withdrawal->amount, 2).' has been rejected.';
        if ($reason) {
            $message .= ' Reason: '.$reason;
        }

        $this->create(
            $withdrawal->user,
            'general',
            'Withdrawal Request Rejected',
            $message,
            'high',
            $this->resolveUserDashboardUrl($withdrawal->user),
            $withdrawal
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $withdrawal->user->email,
                new WithdrawalStatusNotification($withdrawal, 'rejected', $reason)
            );
        }
    }

    /**
     * Create an in-app activity notification for account actions.
     */
    public function notifyAccountActivity(User $user, string $title, string $message, string $priority = 'normal'): void
    {
        $this->create($user, 'general', $title, $message, $priority, '/notifications');
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Loan review lifecycle notifications
    // ─────────────────────────────────────────────────────────────────────────

    public function notifyLoanUnderReview(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Application Under Review',
            "Your loan application {$loan->loan_number} has been assigned to a loan officer for review and background check.",
        );
    }

    public function notifyLoanEndorsedForApproval(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Application Endorsed',
            "Your loan application {$loan->loan_number} has been marked for approval and is awaiting final confirmation from the General Manager.",
            'high',
        );
    }

    public function notifyLoanAssignedToOfficer(Loan $loan, User $officer): void
    {
        $borrowerName = trim(($loan->user?->personalData?->first_name ?? '').' '.($loan->user?->personalData?->last_name ?? ''));
        $borrowerLabel = $borrowerName ?: ($loan->user?->user_number ?? 'a member');

        $this->create(
            $officer,
            'general',
            'Loan Application Assigned for Background Check',
            "Loan {$loan->loan_number} ({$borrowerLabel}) was assigned to you for background check and interview.",
            'high',
            '/dashboard/services?service=loan-review',
            $loan
        );
    }

    public function notifyManagersLoanForApproval(Loan $loan): void
    {
        $loan->loadMissing('user.personalData');
        $borrowerName = trim(($loan->user?->personalData?->first_name ?? '').' '.($loan->user?->personalData?->last_name ?? ''));
        $borrowerLabel = $borrowerName ?: ($loan->user?->user_number ?? 'a member');

        $approvers = User::query()
            ->where('account_status', 'active')
            ->where('is_officer', true)
            ->whereKeyNot($loan->user_id)
            ->when($loan->reviewed_by, fn ($q) => $q->whereKeyNot($loan->reviewed_by))
            ->get()
            ->filter(function (User $candidate) use ($loan): bool {
                if (! $candidate->can('loans.approve')) {
                    return false;
                }

                if (! BranchScope::canAccessBranch($candidate, $loan->branch_id)) {
                    return false;
                }

                return $candidate->hasRole('manager') || $candidate->hasRole('chairman');
            });

        $managers = $approvers->filter(fn (User $candidate) => $candidate->hasRole('manager'));
        $recipients = $managers->isNotEmpty() ? $managers : $approvers;

        foreach ($recipients as $recipient) {
            $this->create(
                $recipient,
                'general',
                'Loan Marked for Final Approval',
                "Loan {$loan->loan_number} ({$borrowerLabel}) passed background check and is ready for your final approval.",
                'high',
                '/dashboard/services?service=loan-review',
                $loan
            );
        }
    }

    public function notifyLoanReturnedToOfficer(Loan $loan, ?string $notes = null): void
    {
        $officer = $loan->assignedLoanOfficer;
        if (! $officer || $officer->account_status !== 'active') {
            return;
        }

        $message = "Loan {$loan->loan_number} was returned by management for further review.";
        if (filled($notes)) {
            $message .= ' Notes: '.$notes;
        }

        $this->create(
            $officer,
            'general',
            'Loan Returned for Further Review',
            $message,
            'high',
            '/dashboard/services?service=loan-review',
            $loan
        );
    }

    public function notifyLoanSubmitted(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Application Submitted',
            "Your loan application {$loan->loan_number} was submitted and is awaiting review.",
        );

        $this->notifyCoMakers($loan);
    }

    /**
     * Notify co-makers listed on a loan application or update.
     *
     * @param  list<int>  $onlyUserIds
     */
    public function notifyCoMakers(Loan $loan, array $onlyUserIds = []): void
    {
        $loan->loadMissing('groupMembers', 'user.personalData');

        $coMakers = $onlyUserIds !== []
            ? $loan->groupMembers->whereIn('id', $onlyUserIds)
            : $loan->groupMembers;

        if ($coMakers->isEmpty()) {
            return;
        }

        $borrowerName = trim(($loan->user?->personalData?->first_name ?? '').' '.($loan->user?->personalData?->last_name ?? ''));
        $borrowerLabel = $borrowerName ?: ($loan->user?->user_number ?? 'a cooperative member');

        foreach ($coMakers as $member) {
            if ((int) $member->id === (int) $loan->user_id) {
                continue;
            }

            $this->create(
                $member,
                'general',
                'Listed as Loan Co-Maker',
                "You were listed as a co-maker on loan {$loan->loan_number} for {$borrowerLabel}.",
                'normal',
                $this->resolveUserDashboardUrl($member),
                $loan,
            );
        }
    }

    public function notifyLoanInterviewCompleted(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Interview Completed',
            "The interview for your loan application {$loan->loan_number} has been completed.",
        );
    }

    public function notifyLoanReturnedForReview(Loan $loan, ?string $notes = null): void
    {
        $message = "Your loan application {$loan->loan_number} was returned for further review.";
        if (filled($notes)) {
            $message .= ' Notes: '.$notes;
        }

        $this->notifyLoanLifecycle($loan, 'Loan Application Returned for Review', $message, 'high');
    }

    public function notifyLoanDisbursed(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Disbursed',
            'Your loan '.$loan->loan_number.' funds of ₱'.number_format((float) $loan->loan_amount, 2).' have been released to your savings account.',
            'high',
        );
    }

    public function notifyLoanClosed(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Paid Off',
            "Your loan {$loan->loan_number} has been marked as paid off.",
            'normal',
        );
    }

    public function notifyLoanDetailsUpdated(Loan $loan): void
    {
        $this->notifyLoanLifecycle(
            $loan,
            'Loan Application Updated',
            "The details for your loan application {$loan->loan_number} have been updated.",
        );
    }

    private function notifyLoanLifecycle(Loan $loan, string $title, string $message, string $priority = 'normal', string $type = 'general'): void
    {
        $applicant = $loan->user;
        if (! $applicant) {
            return;
        }

        $this->create(
            $applicant,
            $type,
            $title,
            $message,
            $priority,
            $this->resolveUserDashboardUrl($applicant),
            $loan,
        );

        $this->safeSendEmail(
            $applicant->email,
            new LoanLifecycleNotification($loan, $title, $message),
            'loan.lifecycle',
        );
    }

    public function notifyLoanReviewRejected(Loan $loan, string $reason = '', bool $sendEmail = true): void
    {
        $message = "Your loan application {$loan->loan_number} has been rejected during review.";
        if ($reason) {
            $message .= ' Reason: '.$reason;
        }

        $this->create(
            $loan->user,
            'loan_rejected',
            'Loan Application Rejected',
            $message,
            'high',
            $this->resolveUserDashboardUrl($loan->user),
            $loan
        );

        if ($sendEmail) {
            $this->safeSendEmail(
                $loan->user?->email,
                new LoanStatusNotification($loan, 'rejected', $reason)
            );
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Security alert notifications
    // ─────────────────────────────────────────────────────────────────────────

    private function safeSendSecuritySms(User $user, string $message): void
    {
        $phone = $user->contact?->phone_no;
        if (! $phone || ! $user->contact?->phone_verified_at) {
            return;
        }

        if (! app(TextBeeService::class)->isEnabled()) {
            return;
        }

        try {
            SendSmsJob::dispatch($phone, $message, 'security.alert');
        } catch (Throwable $e) {
            Log::warning("Security alert SMS job dispatch failed for user {$user->id}: {$e->getMessage()}");
            app(TextBeeService::class)->send($phone, $message);
        }
    }

    public function notifyNewLogin(User $user, string $ipAddress, bool $sendEmail = true, string $otpStatus = 'trusted', bool $isNewDevice = false): void
    {
        $this->create(
            $user,
            'security_alert',
            'New Sign-in Detected',
            "A new login to your account was detected from IP: {$ipAddress}.",
            'high',
            '/notifications'
        );

        if ($sendEmail) {
            try {
                SendSecurityAlertJob::dispatch($user->id, 'new_login', [
                    'ip_address' => $ipAddress,
                    'otp_status' => $otpStatus,
                    'is_new_device' => $isNewDevice,
                ]);
            } catch (Throwable $e) {
                Log::warning("Failed to dispatch security alert job: {$e->getMessage()}");
            }
        }

        $prefix = config('cooperative.sms_prefix');
        $this->safeSendSecuritySms($user, "{$prefix} Alert: A new login was detected on your account from IP: {$ipAddress}.");
    }

    public function notifyNewDeviceLogin(User $user, string $ipAddress, string $otpStatus): void
    {
        $this->notifyNewLogin($user, $ipAddress, true, $otpStatus, true);
    }

    public function notifyFailedLogins(User $user, int $attempts, string $ipAddress, bool $sendEmail = true): void
    {
        $this->create(
            $user,
            'security_alert',
            'Multiple Failed Login Attempts',
            "We detected {$attempts} failed login attempts from IP: {$ipAddress}. If this wasn't you, please change your password immediately.",
            'urgent',
            '/notifications'
        );

        if ($sendEmail) {
            try {
                SendSecurityAlertJob::dispatchSync($user->id, 'failed_login', [
                    'attempts' => $attempts,
                    'ip_address' => $ipAddress,
                ]);
            } catch (Throwable $e) {
                Log::warning("Failed to dispatch security alert job: {$e->getMessage()}");
            }
        }

        $prefix = config('cooperative.sms_prefix');
        $this->safeSendSecuritySms($user, "{$prefix} Alert: We detected {$attempts} failed login attempts from IP: {$ipAddress}. If this wasn't you, secure your account.");
    }

    public function notifyPasswordChanged(User $user, bool $sendEmail = true): void
    {
        $this->create(
            $user,
            'security_alert',
            'Password Changed',
            "Your password was recently changed. If you didn't make this change, please contact support immediately.",
            'high',
            '/notifications'
        );

        if ($sendEmail) {
            try {
                SendSecurityAlertJob::dispatchSync($user->id, 'password_changed');
            } catch (Throwable $e) {
                Log::warning("Failed to dispatch security alert job: {$e->getMessage()}");
            }
        }

        $prefix = config('cooperative.sms_prefix');
        $this->safeSendSecuritySms($user, "{$prefix} Alert: Your account password was changed. Contact support immediately if this wasn't you.");
    }

    public function notifyEmailChanged(User $user, string $newEmail, bool $sendEmail = true): void
    {
        $this->create(
            $user,
            'security_alert',
            'Email Address Changed',
            "Your email address was changed to {$newEmail}. If you didn't make this change, please contact support immediately.",
            'high',
            '/notifications'
        );

        if ($sendEmail) {
            try {
                SendSecurityAlertJob::dispatchSync($user->id, 'email_changed', ['new_email' => $newEmail]);
            } catch (Throwable $e) {
                Log::warning("Failed to dispatch security alert job: {$e->getMessage()}");
            }
        }

        $prefix = config('cooperative.sms_prefix');
        $this->safeSendSecuritySms($user, "{$prefix} Alert: Your account email was changed to {$newEmail}. Contact support if this wasn't you.");
    }

    public function notifyEmailVerification(User $user): void
    {
        $this->create(
            $user,
            'email_verification',
            'Verify Your Email',
            'Please verify your email address to access all features.',
            'high',
            $this->routeIfExists('verification.notice', '/notifications')
        );
    }

    /**
     * Notify review officers (accountant, manager, chairman, admin) that a new membership
     * application is awaiting their review. In-app only.
     */
    public function notifyMemberApplicationSubmitted(User $applicant): void
    {
        $name = trim(($applicant->personalData->first_name ?? '').' '.($applicant->personalData->last_name ?? ''));

        // Officer roles are not guaranteed to exist (e.g. before the seeder has
        // run). Skip notifying when the role setup is incomplete instead of
        // failing the whole registration.
        try {
            $reviewers = User::role(['admin', 'chairman', 'manager', 'accountant'])->get();
        } catch (RoleDoesNotExist) {
            return;
        }

        foreach ($reviewers as $reviewer) {
            $this->create(
                $reviewer,
                'member_application',
                'New Membership Application',
                "{$name} ({$applicant->email}) submitted a membership application and is awaiting review.",
                'high',
                '/dashboard/members?status=pending',
                $applicant
            );
        }
    }

    /**
     * Activate the applicant's account and email them the activation link.
     * Reuses Laravel's signed email verification link as the activation link.
     */
    public function sendMemberActivationEmail(User $user): void
    {
        if (! $user->email) {
            return;
        }

        $this->create(
            $user,
            'member_approved',
            'Membership Approved',
            'Congratulations! Your membership application has been approved. Click the link in your email to activate your account.',
            'high',
            $this->routeIfExists('verification.notice', '/notifications')
        );

        $activationUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1((string) $user->email)]
        );

        $this->safeSendEmail(
            $user->email,
            new MemberApplicationStatusMail($user, 'approved', '', $activationUrl),
            'member.approved'
        );
    }

    public function sendMemberPasswordSetupInvitation(User $user): void
    {
        if (! $user->email || ! $user->must_set_password) {
            return;
        }

        $token = Password::broker()->createToken($user);
        $setupUrl = url('/reset-password?'.http_build_query([
            'token' => $token,
            'email' => $user->email,
            'setup' => 1,
        ]));

        $this->safeSendEmail(
            $user->email,
            new MemberPasswordSetupMail($user->name ?: 'Member', $setupUrl),
            'member.password_setup'
        );
    }

    /**
     * Email the applicant a decline notice using the original (pre-scramble) email.
     */
    public function sendMemberDeclineEmail(string $toEmail, string $name, string $reason = ''): void
    {
        if (! $toEmail) {
            return;
        }

        $this->safeSendEmail(
            $toEmail,
            new MemberApplicationStatusMail(null, 'declined', $reason, null, $name),
            'member.declined'
        );
    }

    /**
     * Record an in-app "verify your email" notification and email the signed
     * verification link to the user.
     */
    public function sendEmailVerification(User $user): void
    {
        if (! $user->email) {
            return;
        }

        $this->notifyEmailVerification($user);

        $verificationUrl = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1((string) $user->email)]
        );

        $this->safeSendEmail(
            $user->email,
            new EmailVerificationMail($user, $verificationUrl),
            'email.verification'
        );
    }

    /**
     * Delete old read notifications (older than 30 days)
     */
    public function cleanupOldNotifications(): int
    {
        return Notification::where('is_read', true)
            ->where('read_at', '<', now()->subDays(30))
            ->delete();
    }

    /**
     * Delete expired notifications
     */
    public function cleanupExpiredNotifications(): int
    {
        return Notification::where('expires_at', '<', now())
            ->delete();
    }

    /**
     * Notify support staff that a new ticket has been submitted.
     */
    public function notifyNewTicket(Ticket $ticket): void
    {
        $creatorName = $ticket->user?->name ?: 'A member';
        try {
            $supportOfficers = User::role(['admin', 'chairman', 'manager', 'accountant'])->get();
        } catch (RoleDoesNotExist) {
            $supportOfficers = User::whereIn('role', ['admin', 'chairman', 'manager', 'accountant'])->get();
        }

        foreach ($supportOfficers as $officer) {
            if ($officer->id === $ticket->user_id) {
                continue;
            }

            $this->create(
                $officer,
                'ticket_created',
                'New Support Ticket: '.$ticket->ticket_number,
                "{$creatorName} submitted ticket: \"{$ticket->subject}\"",
                'normal',
                '/dashboard/tickets',
                $ticket
            );
        }
    }

    /**
     * Notify participant about a new reply on a ticket.
     */
    public function notifyTicketReply(Ticket $ticket, TicketMessage $message): void
    {
        $author = $message->user;
        $isAuthorStaff = $author ? $author->isSupportStaff() : false;

        if ($isAuthorStaff) {
            if ($ticket->user && $ticket->user->id !== $author->id) {
                $this->create(
                    $ticket->user,
                    'ticket_reply',
                    'Support Replied: '.$ticket->ticket_number,
                    'Support replied to your ticket: "'.substr($message->message, 0, 80).'"',
                    'normal',
                    '/dashboard/settings',
                    $ticket
                );
            }
        } else {
            if ($ticket->assignee && $ticket->assignee->id !== $author->id) {
                $recipients = collect([$ticket->assignee]);
            } else {
                try {
                    $recipients = User::role(['admin', 'chairman', 'manager', 'accountant'])->get();
                } catch (RoleDoesNotExist) {
                    $recipients = User::whereIn('role', ['admin', 'chairman', 'manager', 'accountant'])->get();
                }
            }

            foreach ($recipients as $recipient) {
                if ($recipient->id === $author->id) {
                    continue;
                }

                $this->create(
                    $recipient,
                    'ticket_reply',
                    'New Reply on '.$ticket->ticket_number,
                    ($author ? $author->name : 'User').' replied: "'.substr($message->message, 0, 80).'"',
                    'normal',
                    '/dashboard/tickets',
                    $ticket
                );
            }
        }
    }

    /**
     * Notify ticket owner when status changes.
     */
    public function notifyTicketStatusChanged(Ticket $ticket, string $oldStatus, string $newStatus): void
    {
        if (! $ticket->user) {
            return;
        }

        $statusLabel = ucwords(str_replace('_', ' ', $newStatus));

        $this->create(
            $ticket->user,
            'ticket_status',
            'Ticket '.$ticket->ticket_number.' Updated',
            "Your ticket status has been changed to {$statusLabel}.",
            $newStatus === 'resolved' ? 'normal' : 'low',
            '/dashboard/settings',
            $ticket
        );
    }
}
