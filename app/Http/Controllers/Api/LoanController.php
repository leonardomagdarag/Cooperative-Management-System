<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Loan;
use App\Models\LoanDocument;
use App\Models\LoanProduct;
use App\Models\PrivilegedActionRequest;
use App\Models\Transaction;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\CountersignService;
use App\Services\LoanAgreementService;
use App\Services\NotificationService;
use App\Support\BranchScope;
use App\Support\FinancialSettings;
use App\Support\SearchFilter;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Pagination\LengthAwarePaginator;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LoanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = Auth::user();
        $canViewAll = (bool) ($user && $user->can('loans.view'));
        $overdueToday = $request->boolean('overdue_today');

        abort_if($overdueToday && ! $canViewAll, 403);

        $query = Loan::with(['branch', 'user.personalData', 'reviewer.personalData', 'groupMembers.personalData', 'product', 'agreement'])
            ->withCount(['transactions', 'documents', 'groupMembers', 'collectionRunItems']);

        if (! $canViewAll) {
            $query->where('user_id', $user->id);
        } else {
            BranchScope::applyToLoans($query, $user, $request->input('branch_id'));
        }

        if ($overdueToday) {
            $query->where('loan_status', 'active')->whereNotNull('disbursed_at');
        }

        // Search
        if ($search = SearchFilter::escapeLike($request->string('search')->toString())) {
            $query->where(function ($q) use ($search) {
                $q->where('loan_number', 'like', "%{$search}%")
                    ->orWhere('loan_type', 'like', "%{$search}%")
                    ->orWhere('loan_amount', 'like', "%{$search}%")
                    ->orWhere('loan_status', 'like', "%{$search}%")
                    ->orWhere('review_status', 'like', "%{$search}%")
                    ->orWhereHas('user.personalData', fn ($sub) => $sub->where('first_name', 'like', "%{$search}%")->orWhere('last_name', 'like', "%{$search}%"))
                    ->orWhereHas('user', fn ($sub) => $sub->where('user_number', 'like', "%{$search}%"));
            });
        }

        if ($request->string('loan_status')->toString() !== '') {
            $query->where('loan_status', $request->string('loan_status')->toString());

            if ($request->string('loan_status')->toString() === 'pending') {
                // A loan still counts as an application only until it has been approved.
                $query->whereNull('approved_by')->whereNull('approved_at');
            }
        }

        if ($from = $request->string('from')->toString()) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->string('to')->toString()) {
            $query->whereDate('created_at', '<=', $to);
        }

        // Sort
        $sortField = $request->string('sort', 'created_at')->toString();
        $sortDirection = $request->string('direction', 'desc')->toString();
        $allowedSorts = ['created_at', 'loan_number', 'loan_amount', 'loan_status', 'loan_type'];
        if ($sortField === 'member') {
            $query->orderBy(User::select('personal_data.first_name')->join('personal_data', 'personal_data.id', '=', 'users.personal_data_id')
                ->whereColumn('users.id', 'loans.user_id')->limit(1), $sortDirection === 'asc' ? 'asc' : 'desc');
        } elseif ($sortField === 'branch') {
            $query->orderBy(Branch::select('name')->whereColumn('branches.id', 'loans.branch_id')->limit(1), $sortDirection === 'asc' ? 'asc' : 'desc');
        } elseif (in_array($sortField, $allowedSorts, true)) {
            $query->orderBy($sortField, $sortDirection === 'asc' ? 'asc' : 'desc');
        }

        $query->orderBy('loans.id');

        $perPage = max(5, min((int) $request->integer('per_page', 10), 50));
        if ($overdueToday) {
            // The schedule includes cent-level installment allocations, reversals,
            // and penalty payments, so calculate from the canonical Loan model.
            $overdueLoans = $query->get()->filter(function (Loan $loan) {
                $metrics = $loan->getCollectionMetrics();
                $loan->setAttribute('overdue_metrics', $metrics);

                return $metrics['amount_due'] > 0;
            })->values();
            $page = max(1, $request->integer('page', 1));
            $paginator = new LengthAwarePaginator(
                $overdueLoans->forPage($page, $perPage)->values(),
                $overdueLoans->count(),
                $perPage,
                $page,
                ['path' => $request->url(), 'query' => $request->query()],
            );
        } else {
            $paginator = $query->paginate($perPage);
        }

        return response()->json([
            'data' => $paginator->getCollection()->map(fn ($l) => [
                'id' => $l->id,
                'loan_number' => $l->loan_number,
                'loan_type' => $l->loan_type,
                'loan_product' => $l->loan_product,
                'loan_product_name' => $l->product?->name,
                'loan_amount' => $l->loan_amount,
                'interest_rate' => $l->interest_rate,
                'term_months' => $l->term_months,
                'payment_frequency' => $l->payment_frequency,
                'loan_status' => $l->loan_status,
                'applied_at' => $l->applied_at?->format('Y-m-d'),
                'approved_at' => $l->approved_at?->format('Y-m-d'),
                'approved_by' => $l->approved_by,
                'has_agreement' => in_array($l->loan_status, LoanAgreementService::ELIGIBLE_STATUSES, true),
                'agreement_number' => $l->agreement?->agreement_number,
                'created_at' => $l->created_at->format('M d, Y'),
                'due_date' => $l->due_date,
                'amount_due' => $l->getAttribute('overdue_metrics')['amount_due'] ?? null,
                'days_overdue' => $l->getAttribute('overdue_metrics')['days_overdue'] ?? null,
                'borrower' => $l->user?->personalData ? [
                    'name' => trim($l->user->personalData->first_name.' '.$l->user->personalData->last_name),
                    'user_number' => $l->user->user_number,
                ] : null,
                'branch_id' => $l->branch_id,
                'branch_name' => $l->branch?->name,
                'review_status' => $l->review_status,
                'review_status_label' => $l->review_status_label,
                'reviewed_by' => $l->reviewed_by,
                'interview_status' => $l->interview_status,
                'interview_schedule' => $l->interview_schedule?->format('Y-m-d\TH:i'),
                'review_notes' => $l->review_notes,
                'can_delete' => $l->deletionBlockReason() === null,
                'reviewer' => $l->reviewer?->personalData ? trim($l->reviewer->personalData->first_name.' '.$l->reviewer->personalData->last_name) : null,
                'co_makers' => $l->groupMembers->map(fn ($m) => [
                    'name' => $m->personalData ? trim($m->personalData->first_name.' '.$m->personalData->last_name) : ($m->user_number ?? "Member #{$m->id}"),
                    'user_number' => $m->user_number,
                    'has_approved' => (bool) $m->pivot->has_approved,
                ])->values(),
            ]),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'can_encode' => (bool) ($user && $user->can('loans.encode')),
        ]);
    }

    public function show(Loan $loan): JsonResponse
    {
        Gate::authorize('view', $loan);

        $loan->load([
            'product',
            'user.personalData.contact',
            'user.personalData.employment',
            'user.personalData.memberId',
            'user.accounts',
            'user.loans' => fn ($query) => $query->where('id', '!=', $loan->id)->latest(),
            'approvedBy.personalData',
            'reviewer.personalData',
            'payments',
            'groupMembers.personalData',
            'documents.uploadedBy.personalData',
            'agreement',
        ]);

        $schedule = $loan->paymentSchedule();
        $totalPaid = $loan->totalPaid();
        $totalPayable = $loan->totalPayable();
        $collectionMetrics = $loan->getCollectionMetrics();
        $lastInstallment = $schedule ? $schedule[count($schedule) - 1] : null;

        return response()->json([
            'id' => $loan->id,
            'loan_number' => $loan->loan_number,
            'loan_type' => $loan->loan_type,
            'loan_type_label' => $loan->loan_type_label,
            'loan_product' => $loan->loan_product,
            'loan_product_name' => $loan->product?->name,
            'loan_amount' => $loan->loan_amount,
            'principal_amount' => $loan->principal_amount ?? $loan->loan_amount,
            'interest_rate' => $loan->interest_rate,
            'term_months' => $loan->term_months,
            'payment_frequency' => $loan->payment_frequency,
            'loan_status' => $loan->loan_status,
            'applied_at' => $loan->applied_at?->format('Y-m-d'),
            'approved_at' => $loan->approved_at?->format('Y-m-d'),
            'has_agreement' => in_array($loan->loan_status, LoanAgreementService::ELIGIBLE_STATUSES, true),
            'agreement_number' => $loan->agreement?->agreement_number,
            'agreement_defaults' => app(LoanAgreementService::class)->previewInstallmentAmounts($loan),
            'due_date' => $loan->due_date,
            'total_paid' => $totalPaid,
            'schedule_paid' => $loan->schedulePaid(),
            'remaining_balance' => $loan->remainingBalance(),
            'accrued_penalty' => $collectionMetrics['accrued_penalty'],
            'amount_due' => $collectionMetrics['amount_due'],
            'penalty_type' => $loan->penalty_type,
            'penalty_amount' => $loan->penalty_amount,
            'penalty_frequency' => $loan->penalty_frequency,
            'interest_extension_penalty' => (bool) $loan->interest_extension_penalty,
            'progress' => $totalPayable > 0 ? round(($loan->schedulePaid() / $totalPayable) * 100, 1) : 0,
            'estimated_interest' => $lastInstallment['total_interest'] ?? max(0, round($loan->totalPayable() - (float) ($loan->principal_amount ?? $loan->loan_amount), 2)),
            'estimated_total_repayment' => $lastInstallment['total_payment'] ?? $loan->totalPayable(),
            'payment_schedule' => $schedule,
            'borrower' => $loan->user?->personalData ? [
                'name' => trim($loan->user->personalData->first_name.' '.$loan->user->personalData->last_name),
                'user_number' => $loan->user->user_number,
                'email' => $loan->user->email,
                'phone' => $loan->user->personalData->contact?->phone_no,
                'employment' => $loan->user->personalData->employment ? [
                    'type' => $loan->user->personalData->employment->employment_type,
                    'company' => $loan->user->personalData->employment->company,
                    'position' => $loan->user->personalData->employment->position,
                    'monthly_income' => $loan->user->personalData->employment->monthly_income,
                    'other_income_source' => $loan->user->personalData->employment->other_income_source,
                    'other_income_amount' => $loan->user->personalData->employment->other_income_amount,
                ] : null,
                'accounts' => $loan->user->accounts->map(fn ($account) => [
                    'type' => $account->account_type,
                    'balance' => $account->balance,
                ])->values(),
                'active_loans' => $loan->user->loans->where('loan_status', 'active')->map(function ($memberLoan) {
                    $schedule = $memberLoan->paymentSchedule() ?? [];
                    $overdueCount = collect($schedule)->filter(fn ($installment) => Carbon::createFromFormat('M d, Y', $installment['due_date'])->startOfDay()->lt(now()->startOfDay())
                        && (float) $installment['amount_due'] > 0.001
                    )->count();

                    return [
                        'loan_number' => $memberLoan->loan_number,
                        'type' => $memberLoan->loan_type,
                        'principal' => $memberLoan->loan_amount,
                        'total_repayment' => $memberLoan->totalPayable() + collect($schedule)->sum(fn ($installment) => (float) ($installment['interest_extension'] ?? 0)),
                        'paid_amount' => $memberLoan->schedulePaid(),
                        'expected_end' => $memberLoan->disbursed_at?->copy()->addMonths((int) $memberLoan->term_months)->format('M d, Y'),
                        'payments_done' => $memberLoan->completedPayments()->whereNull('reversal_of_id')->count(),
                        'overdue_count' => $overdueCount,
                        'remaining_balance' => $memberLoan->remainingBalance(),
                    ];
                })->values(),
                'previous_loans' => $loan->user->loans->where('loan_status', 'paid_off')->map(function ($memberLoan) {
                    $schedule = $memberLoan->paymentSchedule() ?? [];
                    $dueDates = collect($schedule)->keyBy('period')->map(fn ($installment) => Carbon::createFromFormat('M d, Y', $installment['due_date'])->startOfDay());
                    $overdueCount = DB::table('loan_payment_installment_allocations as allocations')
                        ->join('transactions', 'transactions.id', '=', 'allocations.transaction_id')
                        ->where('transactions.loan_id', $memberLoan->id)
                        ->where('transactions.transaction_type', 'loan_payment')
                        ->where('transactions.status', 'completed')
                        ->whereNull('transactions.reversal_of_id')
                        ->whereNotNull('transactions.transaction_date')
                        ->get(['allocations.period', 'transactions.transaction_date'])
                        ->filter(fn ($allocation) => $dueDates->has($allocation->period)
                            && Carbon::parse($allocation->transaction_date)->startOfDay()->gt($dueDates[$allocation->period]))
                        ->pluck('period')
                        ->unique()
                        ->count();

                    return [
                        'loan_number' => $memberLoan->loan_number,
                        'type' => $memberLoan->loan_type,
                        'amount' => $memberLoan->loan_amount,
                        'duration_months' => $memberLoan->term_months,
                        'overdue_count' => $overdueCount,
                    ];
                })->values(),
                'ids' => $loan->user->personalData->memberId ? [
                    'national_id' => $loan->user->personalData->memberId->national_id,
                    'tin' => $loan->user->personalData->memberId->tin,
                    'sss' => $loan->user->personalData->memberId->sss,
                    'philhealth' => $loan->user->personalData->memberId->philhealth,
                    'barangay_id' => $loan->user->personalData->memberId->barangay_id,
                    'photos' => collect([
                        'National ID' => $loan->user->personalData->memberId->national_id_photo,
                        'TIN' => $loan->user->personalData->memberId->tin_photo,
                        'SSS' => $loan->user->personalData->memberId->sss_photo,
                        'PhilHealth' => $loan->user->personalData->memberId->philhealth_photo,
                        'Barangay ID' => $loan->user->personalData->memberId->barangay_id_photo,
                    ])->filter()->map(fn ($path) => asset('storage/'.$path))->values(),
                ] : null,
            ] : null,
            'approved_by' => $loan->approvedBy?->personalData ? [
                'name' => trim($loan->approvedBy->personalData->first_name.' '.$loan->approvedBy->personalData->last_name),
            ] : null,
            'reviewed_by' => $loan->reviewer?->personalData ? [
                'name' => trim($loan->reviewer->personalData->first_name.' '.$loan->reviewer->personalData->last_name),
            ] : null,
            'next_approver' => $loan->loan_status === 'pending'
                ? ($loan->review_status === 'endorsed_for_approval' ? 'Chairman' : 'Loan reviewer')
                : null,
            'payments' => $loan->payments->sortBy(fn ($p) => $p->transaction_date ?? $p->created_at)->values()->map(fn ($p, $idx) => [
                'id' => $p->id,
                'payment_number' => $idx + 1,
                'transaction_number' => $p->transaction_number,
                'amount' => $p->amount,
                'penalty_amount' => $p->penalty_amount,
                'payment_date' => ($p->transaction_date ?? $p->created_at)?->format('M d, Y'),
                'status' => $p->status,
                'is_reversal' => $p->reversal_of_id !== null,
            ]),
            'documents' => $loan->documents->map(fn ($d) => [
                'id' => $d->id,
                'original_name' => $d->original_name,
                'mime_type' => $d->mime_type,
                'file_size' => $d->file_size,
                'url' => route('loans.documents.download', ['loan' => $loan->id, 'document' => $d->id]),
            ]),
            'group_members' => $loan->groupMembers->map(fn ($gm) => [
                'id' => $gm->id,
                'name' => trim(($gm->personalData->first_name ?? '').' '.($gm->personalData->last_name ?? '')),
                'user_number' => $gm->user_number,
                'has_approved' => (bool) $gm->pivot?->has_approved,
            ]),
        ]);
    }

    public function searchMembers(Request $request): JsonResponse
    {
        $search = SearchFilter::escapeLike($request->string('q')->toString());

        if ($search === '') {
            return response()->json(['data' => []]);
        }

        $tokens = array_filter(preg_split('/\s+/', $search));

        $members = User::query()
            ->memberUsers()
            ->with(['personalData', 'branch'])
            ->where(function ($query) use ($search, $tokens) {
                $query->where('user_number', 'like', "%{$search}%")
                    ->orWhereHas('personalData', function ($personalDataQuery) use ($search, $tokens) {
                        $personalDataQuery->where(function ($sub) use ($search) {
                            $sub->where('first_name', 'like', "%{$search}%")
                                ->orWhere('last_name', 'like', "%{$search}%")
                                ->orWhere('mid_name', 'like', "%{$search}%");
                        });
                        if (count($tokens) > 1) {
                            $personalDataQuery->orWhere(function ($tq) use ($tokens) {
                                foreach ($tokens as $token) {
                                    $tq->where(function ($sub) use ($token) {
                                        $sub->where('first_name', 'like', "%{$token}%")
                                            ->orWhere('last_name', 'like', "%{$token}%")
                                            ->orWhere('mid_name', 'like', "%{$token}%");
                                    });
                                }
                            });
                        }
                    });
            });

        BranchScope::applyToUsers($members, Auth::user());

        $members = $members->orderBy('user_number')
            ->limit(8)
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'name' => trim(($m->personalData->first_name ?? '').' '.($m->personalData->last_name ?? '')),
                'user_number' => $m->user_number,
                'branch_id' => $m->branch_id,
                'branch_name' => $m->branch?->name,
            ]);

        return response()->json(['data' => $members]);
    }

    public function loanProducts(): JsonResponse
    {
        $products = LoanProduct::query()->active()->orderBy('sort_order')->orderBy('name')->get()
            ->mapWithKeys(fn (LoanProduct $product) => [
                $product->code => [
                    'code' => $product->code,
                    'name' => $product->name,
                    'base_type' => $product->base_type,
                    'interest_rate' => (float) $product->interest_rate,
                    'max_term' => (int) $product->max_term,
                ],
            ]);

        if ($products->isEmpty()) {
            $products = collect([
                'business' => ['code' => 'business', 'name' => 'Business Loan', 'base_type' => 'business', 'interest_rate' => 3.0, 'max_term' => 12],
                'group' => ['code' => 'group', 'name' => 'Group Loan', 'base_type' => 'group', 'interest_rate' => 1.5, 'max_term' => 6],
                'special' => ['code' => 'special', 'name' => 'Special Loan', 'base_type' => 'special', 'interest_rate' => 2.0, 'max_term' => 12],
            ]);
        }

        return response()->json(['data' => $products]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('encode', Loan::class);

        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
            'loan_product' => [
                'required',
                'string',
                function ($attribute, $value, $fail) {
                    $product = LoanProduct::where('code', $value)->first();
                    if (! $product) {
                        if (! in_array($value, ['business', 'group', 'special'], true)) {
                            $fail('The selected loan product is invalid.');
                        }

                        return;
                    }

                    if (! $product->is_active) {
                        $fail('The selected loan product is currently inactive.');
                    }
                },
            ],
            'loan_type' => 'nullable|in:group,business,special',
            'loan_status' => 'required|in:pending',
            'loan_amount' => 'required|numeric|min:1',
            'interest_rate' => 'required|numeric|min:0|max:100',
            'term_months' => 'required|integer|min:1|max:360',
            'payment_frequency' => 'required|in:weekly,bi-weekly,monthly,quarterly,annually',
            'applied_at' => 'required|date|before_or_equal:today',
            'branch_id' => 'nullable|exists:branches,id',
        ]);

        $product = LoanProduct::where('code', $validated['loan_product'])->first();
        $borrower = User::findOrFail($validated['user_id']);
        $loanBranchId = $validated['branch_id'] ?? $borrower->branch_id;
        abort_unless(
            BranchScope::canAccessBranch(Auth::user(), $borrower->branch_id)
                && BranchScope::canAccessBranch(Auth::user(), $loanBranchId),
            403,
            'You can only encode loans for members and branches you can access.'
        );
        $baseType = $product?->base_type ?? ($validated['loan_type'] ?? (in_array($validated['loan_product'], ['group', 'business', 'special'], true) ? $validated['loan_product'] : 'business'));
        $productCode = $product?->code ?? $validated['loan_product'];

        $appliedAt = Carbon::parse($validated['applied_at'])->startOfDay();

        $loan = Loan::create([
            'user_id' => $validated['user_id'],
            'branch_id' => $loanBranchId,
            'loan_type' => $baseType,
            'loan_product' => $productCode,
            'loan_amount' => $validated['loan_amount'],
            'interest_rate' => $validated['interest_rate'],
            'penalty_type' => $product?->penalty_type ?? 'flat',
            'penalty_amount' => $product?->penalty_amount ?? 0,
            'penalty_frequency' => $product?->penalty_frequency ?? 'per_due',
            'interest_extension_penalty' => $product?->interest_extension_penalty ?? false,
            'term_months' => $validated['term_months'],
            'payment_frequency' => $validated['payment_frequency'],
            'loan_status' => 'pending',
            'encoded_by' => Auth::id(),
            'applied_at' => $appliedAt,
            'approved_at' => null,
            'approved_by' => null,
            'due_date' => null,
        ]);

        app(NotificationService::class)->notifyLoanSubmitted($loan);

        return response()->json([
            'message' => 'Loan encoded. Reference: '.$loan->loan_number,
            'data' => $loan,
        ], 201);
    }

    public function update(Request $request, Loan $loan): JsonResponse
    {
        Gate::authorize('update', $loan);

        $validated = $request->validate([
            'loan_status' => 'prohibited',
            'loan_product' => [
                'nullable',
                'string',
                function ($attribute, $value, $fail) {
                    $product = LoanProduct::where('code', $value)->first();
                    if (! $product) {
                        if (! in_array($value, ['business', 'group', 'special'], true)) {
                            $fail('The selected loan product is invalid.');
                        }

                        return;
                    }

                    if (! $product->is_active) {
                        $fail('The selected loan product is currently inactive.');
                    }
                },
            ],
            'loan_type' => 'nullable|in:group,business,special',
            'loan_amount' => 'required|numeric|min:1',
            'interest_rate' => 'required|numeric|min:0|max:100',
            'term_months' => 'required|integer|min:1|max:360',
            'payment_frequency' => 'required|in:weekly,bi-weekly,monthly,quarterly,annually',
            'due_date' => 'nullable|date',
        ]);

        $updateData = [
            'loan_amount' => $validated['loan_amount'],
            'interest_rate' => $validated['interest_rate'],
            'term_months' => $validated['term_months'],
            'payment_frequency' => $validated['payment_frequency'],
            'due_date' => $loan->disbursed_at ? ($validated['due_date'] ?? $loan->due_date) : null,
        ];

        if (! empty($validated['loan_product'])) {
            $product = LoanProduct::where('code', $validated['loan_product'])->first();
            $updateData['loan_product'] = $product?->code ?? $validated['loan_product'];
            $updateData['loan_type'] = $product?->base_type ?? ($validated['loan_type'] ?? $loan->loan_type);
            if ($product) {
                $updateData['penalty_type'] = $product->penalty_type;
                $updateData['penalty_amount'] = $product->penalty_amount;
                $updateData['penalty_frequency'] = $product->penalty_frequency;
                $updateData['interest_extension_penalty'] = $product->interest_extension_penalty;
            }
        } elseif (! empty($validated['loan_type'])) {
            $updateData['loan_type'] = $validated['loan_type'];
        }

        $loan->update($updateData);

        app(AuditLogService::class)->log('loan.updated', 'Loan record updated.', 'loan', $loan, Auth::user());
        app(NotificationService::class)->notifyLoanDetailsUpdated($loan);

        return response()->json(['message' => 'Loan updated.', 'data' => $loan->fresh()]);
    }

    public function disburse(Request $request, Loan $loan): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('disburse', $loan);

        $validated = $request->validate([
            'destination' => 'required|in:cash,savings',
        ]);

        $releasedLoan = DB::transaction(function () use ($loan, $user, $validated) {
            $lockedLoan = Loan::whereKey($loan->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedLoan->loan_status === 'approved' && ! $lockedLoan->disbursed_at, 409, 'Only approved loans that have not been disbursed can be released.');

            $account = null;
            if ($validated['destination'] === 'savings') {
                $account = $lockedLoan->user?->accounts()
                    ->where('account_type', 'savings')
                    ->lockForUpdate()
                    ->first();
                abort_unless($account, 422, 'Borrower has no savings account.');
            }

            $feeAmount = FinancialSettings::feeAmount('loan_disbursement', (float) $lockedLoan->loan_amount);
            abort_if($feeAmount >= (float) $lockedLoan->loan_amount, 422, 'Loan disbursement fee must be less than the loan amount.');
            Transaction::create([
                'account_id' => $account?->id,
                'loan_id' => $lockedLoan->id,
                'branch_id' => $lockedLoan->branch_id,
                'transaction_type' => 'loan_disbursement',
                'amount' => $lockedLoan->loan_amount,
                'fee_amount' => $feeAmount,
                'status' => 'completed',
                'transaction_mode' => 'counter',
                'transaction_date' => now(),
                'recorded_by' => $user->id,
                'note' => $validated['destination'] === 'cash' ? 'Loan disbursed as physical cash.' : 'Loan disbursed to savings account.',
            ]);

            if ($account) {
                $account->increment('balance', (float) $lockedLoan->loan_amount - $feeAmount);
            }

            $lockedLoan->update([
                'loan_status' => 'active',
                'account_id' => $account?->id,
                'approved_by' => $lockedLoan->approved_by ?? $user->id,
                'approved_at' => $lockedLoan->approved_at ?? now(),
                'disbursed_at' => now(),
                'due_date' => now()->addMonths((int) $lockedLoan->term_months)->toDateString(),
            ]);

            app(AuditLogService::class)->log('loan.disbursed', 'Loan funds released.', 'loan', $lockedLoan, $user, [
                'destination' => $validated['destination'],
                'amount' => $lockedLoan->loan_amount,
            ]);

            return $lockedLoan->fresh();
        });

        app(NotificationService::class)->notifyLoanDisbursed($releasedLoan);

        return response()->json(['message' => 'Loan disbursed.', 'data' => $releasedLoan]);
    }

    public function close(Loan $loan): JsonResponse
    {
        Gate::authorize('close', $loan);

        if ($loan->loan_status === 'paid_off') {
            return response()->json(['message' => 'Loan is already closed.'], 422);
        }

        $outstanding = (float) $loan->remainingBalance();
        if ($outstanding > 0) {
            return response()->json([
                'message' => 'Loan cannot be closed because it still has an outstanding balance of ₱'.number_format($outstanding, 2).'.',
            ], 422);
        }

        $loan->update(['loan_status' => 'paid_off']);

        app(AuditLogService::class)->log('loan.closed', 'Loan marked as paid off.', 'loan', $loan, Auth::user());
        app(NotificationService::class)->notifyLoanClosed($loan);

        return response()->json(['message' => 'Loan closed.', 'data' => $loan->fresh()]);
    }

    public function destroy(Loan $loan): JsonResponse
    {
        Gate::authorize('delete', $loan);

        $blockReason = $loan->deletionBlockReason();
        abort_if($blockReason !== null, 409, $blockReason);

        $pendingRequestExists = PrivilegedActionRequest::query()
            ->where('action_type', 'loan.delete')
            ->where('status', 'pending')
            ->where('expires_at', '>', now())
            ->get()
            ->contains(fn (PrivilegedActionRequest $request) => (int) ($request->payload['loan_id'] ?? 0) === (int) $loan->id);
        abort_if($pendingRequestExists, 409, 'This loan already has a pending deletion request.');

        $countersign = app(CountersignService::class);
        $hasIndependentChairman = User::role('chairman')
            ->where('account_status', 'active')
            ->whereNotIn('id', array_filter([Auth::id(), $loan->user_id]))
            ->get()
            ->contains(fn (User $chairman) => $countersign->canDecide($chairman));
        abort_unless($hasIndependentChairman, 422, 'A different active chairman who is not the borrower and has oversight approval is required to countersign this request.');

        $pending = $countersign->request('loan.delete', [
            'loan_id' => $loan->id,
            'loan_number' => $loan->loan_number,
            'borrower_id' => $loan->user_id,
            'loan_amount' => (string) $loan->loan_amount,
            'requested_by' => Auth::id(),
        ], Auth::user());

        app(AuditLogService::class)->log(
            'loan.delete_requested',
            'Loan deletion submitted for chairman countersign.',
            'loan',
            $loan,
            Auth::user(),
            ['request_id' => $pending->id]
        );

        return response()->json([
            'message' => 'Loan deletion is awaiting countersign approval from another active chairman.',
            'request_id' => $pending->id,
            'status' => 'pending',
        ], 202);
    }

    public function review(Request $request, Loan $loan): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('review', $loan);

        $validated = $request->validate([
            'action' => 'required|in:start_review,endorse,reject,interview_complete,approve,return_for_review',
            'notes' => 'nullable|string|max:1000',
            'interview_schedule' => 'nullable|date|after:now',
            'agreement_deductions' => 'nullable|array',
            'agreement_deductions.savings' => 'nullable|numeric|min:0|max:1000000',
            'agreement_deductions.insurance' => 'nullable|numeric|min:0|max:1000000',
            'agreement_deductions.share_capital' => 'nullable|numeric|min:0|max:1000000',
        ]);

        $action = $validated['action'];
        $deductionOverrides = $validated['agreement_deductions'] ?? [];

        switch ($action) {
            case 'start_review':
                $loan->update(['review_status' => 'under_review', 'reviewed_by' => $user->id, 'reviewed_at' => now()]);
                app(NotificationService::class)->notifyLoanUnderReview($loan);
                break;

            case 'endorse':
                $chairmanAutoApproves = $user->hasRole('chairman') && $user->can('loans.approve');
                if ($chairmanAutoApproves) {
                    Gate::authorize('finalApprove', $loan);
                }
                $loan->update(['review_status' => 'endorsed_for_approval', 'reviewed_by' => $user->id, 'reviewed_at' => now()]);
                app(NotificationService::class)->notifyLoanEndorsedForApproval($loan);
                if ($chairmanAutoApproves) {
                    $loan->update([
                        'loan_status' => 'approved',
                        'approved_by' => $user->id,
                        'approved_at' => now(),
                        'due_date' => null,
                    ]);
                    app(LoanAgreementService::class)->generateForApprovedLoan($loan, $user, $deductionOverrides);
                    app(NotificationService::class)->notifyLoanApproved($loan);
                    app(AuditLogService::class)->log(
                        'loan.approved',
                        'Loan endorsed and directly approved by chairman.',
                        'loan',
                        $loan,
                        $user
                    );
                }
                break;

            case 'reject':
                // A review rejection is terminal for the application: move the
                // loan out of 'pending' so it stops counting as an open
                // application (review queue, eligibility checks, status pills).
                $loan->update([
                    'loan_status' => 'rejected',
                    'review_status' => 'review_rejected',
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                    'review_notes' => $validated['notes'] ?? null,
                ]);
                app(NotificationService::class)->notifyLoanReviewRejected($loan, $validated['notes'] ?? null);
                break;

            case 'interview_complete':
                $loan->update([
                    'interview_status' => 'completed',
                    'interview_notes' => $validated['notes'] ?? null,
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                ]);
                if ($validated['interview_schedule'] ?? null) {
                    $loan->update(['interview_schedule' => $validated['interview_schedule']]);
                }
                app(NotificationService::class)->notifyLoanInterviewCompleted($loan);
                break;

            case 'approve':
                Gate::authorize('finalApprove', $loan);
                if ($loan->review_status !== 'endorsed_for_approval') {
                    return response()->json(['message' => 'Loan must be endorsed before it can be approved.'], 422);
                }
                $loan->update([
                    'loan_status' => 'approved',
                    'approved_by' => $user->id,
                    'approved_at' => now(),
                    'due_date' => null,
                ]);
                app(LoanAgreementService::class)->generateForApprovedLoan($loan, $user, $deductionOverrides);
                app(NotificationService::class)->notifyLoanApproved($loan);
                break;

            case 'return_for_review':
                Gate::authorize('finalApprove', $loan);
                if ($loan->review_status !== 'endorsed_for_approval') {
                    return response()->json(['message' => 'Only endorsed loans can be returned for review.'], 422);
                }
                $loan->update([
                    'review_status' => 'under_review',
                    'review_notes' => $validated['notes'] ?? null,
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                ]);
                app(NotificationService::class)->notifyLoanReturnedForReview($loan, $validated['notes'] ?? null);
                break;
        }

        app(AuditLogService::class)->log('loan.review', "Loan review action: {$action}", 'loan', $loan, $user);

        $loan->load('agreement');

        return response()->json([
            'message' => "Loan review action '{$action}' processed.",
            'data' => $loan,
            'has_agreement' => in_array($loan->loan_status, LoanAgreementService::ELIGIBLE_STATUSES, true),
            'agreement_number' => $loan->agreement?->agreement_number,
        ]);
    }

    public function agreement(Loan $loan, LoanAgreementService $service): JsonResponse
    {
        Gate::authorize('view', $loan);

        if (! $service->isEligibleLoan($loan)) {
            return response()->json([
                'message' => 'Loan agreements are only available after final loan approval.',
            ], 422);
        }

        $agreement = $service->ensureForLoan($loan, Auth::user());

        return response()->json([
            'data' => $service->renderViewData($agreement),
        ]);
    }

    public function agreementPdf(Loan $loan, LoanAgreementService $service): Response
    {
        Gate::authorize('view', $loan);

        if (! $service->isEligibleLoan($loan)) {
            abort(422, 'Loan agreements are only available after final loan approval.');
        }

        $agreement = $service->ensureForLoan($loan, Auth::user());
        $viewData = $service->renderViewData($agreement);

        $filename = 'Loan-Agreement-'.preg_replace('/[^A-Za-z0-9_-]/', '-', (string) $loan->loan_number).'.pdf';

        return Pdf::loadView('loans.agreement-pdf', $viewData)
            ->setPaper('a4', 'portrait')
            ->download($filename);
    }

    public function uploadDocument(Request $request, Loan $loan): JsonResponse
    {
        Gate::authorize('uploadDocument', $loan);

        $validated = $request->validate([
            'document' => ['required', 'file', 'mimes:jpg,jpeg,png,gif,webp,pdf', 'max:10240'],
        ]);

        $upload = $validated['document'];
        $path = $upload->store('loan-documents/'.$loan->id, 'local');

        $document = $loan->documents()->create([
            'original_name' => $upload->getClientOriginalName(),
            'storage_path' => $path,
            'mime_type' => $upload->getMimeType(),
            'file_size' => $upload->getSize(),
            'uploaded_by' => Auth::id(),
        ]);

        if ($loan->user) {
            app(NotificationService::class)->notifyAccountActivity(
                $loan->user,
                'New document uploaded',
                'A supporting document was added to your loan '.$loan->loan_number.'.',
                'normal'
            );
        }

        return response()->json([
            'message' => 'Loan document uploaded successfully.',
            'document' => [
                'id' => $document->id,
                'original_name' => $document->original_name,
                'mime_type' => $document->mime_type,
                'file_size' => $document->file_size,
                'url' => route('loans.documents.download', ['loan' => $loan->id, 'document' => $document->id]),
                'uploaded_at' => $document->created_at->toISOString(),
            ],
        ], 201);
    }

    public function downloadDocument(Request $request, Loan $loan, LoanDocument $document): StreamedResponse|Response
    {
        Gate::authorize('view', $loan);

        abort_unless($document->loan_id === $loan->id, 404);

        $disposition = $request->query('disposition', 'inline');
        $asAttachment = $disposition === 'attachment' || $request->boolean('download');

        if (Storage::disk('local')->exists($document->storage_path)) {
            return $asAttachment
                ? Storage::disk('local')->download($document->storage_path, $document->original_name)
                : Storage::disk('local')->response($document->storage_path, $document->original_name);
        }

        if (Storage::disk('public')->exists($document->storage_path)) {
            return $asAttachment
                ? Storage::disk('public')->download($document->storage_path, $document->original_name)
                : Storage::disk('public')->response($document->storage_path, $document->original_name);
        }

        abort(404, 'Document file not found.');
    }
}
