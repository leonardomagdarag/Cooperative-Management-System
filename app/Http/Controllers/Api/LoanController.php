<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Loan;
use App\Models\LoanBackgroundCheck;
use App\Models\LoanBackgroundCheckDocument;
use App\Models\LoanDocument;
use App\Models\LoanProduct;
use App\Models\PrivilegedActionRequest;
use App\Models\Transaction;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\CountersignService;
use App\Services\NotificationService;
use App\Support\BranchScope;
use App\Support\FinancialSettings;
use App\Support\LoanBackgroundCheckCatalog;
use App\Support\LoanCoMakers;
use App\Support\SearchFilter;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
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

        $query = Loan::with([
            'branch',
            'user.personalData',
            'reviewer.personalData',
            'assignedLoanOfficer.personalData',
            'backgroundCheck',
            'groupMembers.personalData',
            'product',
        ])->withCount(['transactions', 'documents', 'groupMembers', 'collectionRunItems', 'backgroundCheck']);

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

        if ($request->filled('review_status')) {
            $reviewStatus = $request->string('review_status')->toString();
            if ($reviewStatus === 'unassigned') {
                $query->whereNull('review_status');
            } elseif (in_array($reviewStatus, ['under_review', 'endorsed_for_approval', 'review_rejected'], true)) {
                $query->where('review_status', $reviewStatus);
            }
        }

        if ($request->boolean('assigned_to_me')) {
            abort_unless($canViewAll, 403);
            $query->where('assigned_loan_officer_id', $user->id);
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
                'created_at' => $l->created_at->format('M d, Y'),
                'due_date' => $l->due_date,
                'amount_due' => $l->getAttribute('overdue_metrics')['amount_due'] ?? null,
                'days_overdue' => $l->getAttribute('overdue_metrics')['days_overdue'] ?? null,
                'borrower' => $l->user?->personalData ? [
                    'id' => $l->user_id,
                    'name' => trim($l->user->personalData->first_name.' '.$l->user->personalData->last_name),
                    'user_number' => $l->user->user_number,
                ] : null,
                'user_id' => $l->user_id,
                'branch_id' => $l->branch_id,
                'branch_name' => $l->branch?->name,
                'review_status' => $l->review_status,
                'review_status_label' => $l->review_status_label,
                'reviewed_by' => $l->reviewed_by,
                'assigned_loan_officer_id' => $l->assigned_loan_officer_id,
                'assigned_loan_officer' => $l->assignedLoanOfficer ? [
                    'id' => $l->assigned_loan_officer_id,
                    'name' => $this->displayUserName($l->assignedLoanOfficer),
                    'user_number' => $l->assignedLoanOfficer->user_number,
                ] : null,
                'assigned_at' => $l->assigned_at?->toISOString(),
                'interview_status' => $l->interview_status,
                'interview_schedule' => $l->interview_schedule?->format('Y-m-d\TH:i'),
                'review_notes' => $l->review_notes,
                'can_delete' => $l->deletionBlockReason() === null,
                'reviewer' => $l->reviewer?->personalData ? trim($l->reviewer->personalData->first_name.' '.$l->reviewer->personalData->last_name) : null,
                'co_makers' => $l->coMakerDetails(),
                'background_check_summary' => $canViewAll
                    ? LoanBackgroundCheckCatalog::summarize(
                        $l->backgroundCheck?->checklist,
                        $l->backgroundCheck?->recommendation,
                        $l->backgroundCheck?->conditions,
                        ($l->group_members_count ?? 0) > 0,
                        (bool) $l->backgroundCheck?->isLocked()
                    )
                    : null,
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
            'user.personalData.address',
            'user.personalData.employment',
            'user.personalData.memberId',
            'user.accounts',
            'user.loans' => fn ($query) => $query->where('id', '!=', $loan->id)->latest(),
            'approvedBy.personalData',
            'reviewer.personalData',
            'assignedLoanOfficer.personalData',
            'backgroundCheck.conductedBy.personalData',
            'backgroundCheck.documents.uploadedBy.personalData',
            'payments',
            'groupMembers.personalData',
            'documents.uploadedBy.personalData',
        ]);

        $schedule = $loan->paymentSchedule();
        $totalPaid = $loan->totalPaid();
        $totalPayable = $loan->totalPayable();
        $collectionMetrics = $loan->getCollectionMetrics();
        $lastInstallment = $schedule ? $schedule[count($schedule) - 1] : null;
        $address = $loan->user?->personalData?->address;
        $canViewBackgroundCheck = Gate::allows('viewBackgroundCheck', $loan);
        $assignedOfficerName = $loan->assignedLoanOfficer ? $this->displayUserName($loan->assignedLoanOfficer) : null;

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
            'review_status' => $loan->review_status,
            'review_status_label' => $loan->review_status_label,
            'review_notes' => $loan->review_notes,
            'interview_status' => $loan->interview_status,
            'interview_schedule' => $loan->interview_schedule?->format('Y-m-d\TH:i'),
            'interview_notes' => $loan->interview_notes,
            'assigned_loan_officer_id' => $loan->assigned_loan_officer_id,
            'assigned_loan_officer' => $loan->assignedLoanOfficer ? [
                'id' => $loan->assigned_loan_officer_id,
                'name' => $assignedOfficerName,
                'user_number' => $loan->assignedLoanOfficer->user_number,
            ] : null,
            'assigned_at' => $loan->assigned_at?->toISOString(),
            'applied_at' => $loan->applied_at?->format('Y-m-d'),
            'approved_at' => $loan->approved_at?->format('Y-m-d'),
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
                'address' => $address ? [
                    'street' => $address->street,
                    'barangay' => $address->barangay,
                    'city_municipality' => $address->city_municipality,
                    'province' => $address->province,
                    'region' => $address->region,
                    'zip_code' => $address->zip_code,
                    'country' => $address->country,
                    'full_address' => implode(', ', array_filter([
                        $address->street,
                        $address->barangay,
                        $address->city_municipality,
                        $address->province,
                        $address->zip_code,
                    ])),
                ] : null,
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
            'reviewed_by' => $loan->reviewer ? [
                'id' => $loan->reviewed_by,
                'name' => $this->displayUserName($loan->reviewer),
            ] : null,
            'next_approver' => $loan->loan_status === 'pending'
                ? match ($loan->review_status) {
                    'endorsed_for_approval' => 'General Manager',
                    'under_review' => $assignedOfficerName ?: 'Loan Officer',
                    default => 'Loan Officer',
                }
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
            'group_members' => $coMakerDetails = $loan->coMakerDetails(),
            'co_makers' => $coMakerDetails,
            ...($canViewBackgroundCheck ? ['background_check' => $this->serializeBackgroundCheck($loan)] : []),
        ]);
    }

    public function searchMembers(Request $request): JsonResponse
    {
        $actor = Auth::user();
        $validated = $request->validate(['co_maker_for' => 'sometimes|required|integer|min:1']);
        $borrowerId = isset($validated['co_maker_for']) ? (int) $validated['co_maker_for'] : null;
        if ($borrowerId !== null) {
            abort_unless($actor->can('loans.create') || $actor->can('services.create') || Gate::allows('encode', Loan::class), 403);
        } else {
            abort_unless($actor->can('loans.view') || Gate::allows('encode', Loan::class), 403);
        }

        $search = SearchFilter::escapeLike(trim($request->string('q')->toString()));

        if ($search === '') {
            return response()->json(['data' => []]);
        }

        $tokens = array_filter(preg_split('/\s+/', $search));

        $members = ($borrowerId === null
            ? BranchScope::applyToUsers(User::query()->memberUsers(), $actor)
            : LoanCoMakers::eligibleMembers($actor, $borrowerId))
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
                    'required_co_makers' => (int) $product->required_co_makers,
                ],
            ]);

        if ($products->isEmpty()) {
            $products = collect([
                'business' => ['code' => 'business', 'name' => 'Business Loan', 'base_type' => 'business', 'interest_rate' => 3.0, 'max_term' => 12, 'required_co_makers' => 0],
                'group' => ['code' => 'group', 'name' => 'Group Loan', 'base_type' => 'group', 'interest_rate' => 1.5, 'max_term' => 6, 'required_co_makers' => 4],
                'special' => ['code' => 'special', 'name' => 'Special Loan', 'base_type' => 'special', 'interest_rate' => 2.0, 'max_term' => 12, 'required_co_makers' => 0],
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
            ...LoanCoMakers::RULES,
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

        $loanData = [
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
        ];

        $actor = Auth::user();
        $loan = DB::transaction(function () use ($validated, $actor, $borrower, $product, $loanData) {
            $coMakers = LoanCoMakers::validate($validated['co_makers'] ?? [], $actor, $borrower->id, $product?->required_co_makers ?? 0);
            $loan = Loan::create($loanData);
            $loan->groupMembers()->attach($coMakers);

            return $loan;
        });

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
            ...LoanCoMakers::RULES,
        ]);

        $updateData = [
            'loan_amount' => $validated['loan_amount'],
            'interest_rate' => $validated['interest_rate'],
            'term_months' => $validated['term_months'],
            'payment_frequency' => $validated['payment_frequency'],
            'due_date' => $loan->disbursed_at ? ($validated['due_date'] ?? $loan->due_date) : null,
        ];

        $effectiveProduct = null;
        if (! empty($validated['loan_product'])) {
            $effectiveProduct = LoanProduct::where('code', $validated['loan_product'])->first();
            $updateData['loan_product'] = $effectiveProduct?->code ?? $validated['loan_product'];
            $updateData['loan_type'] = $effectiveProduct?->base_type ?? ($validated['loan_type'] ?? $loan->loan_type);
            if ($effectiveProduct) {
                $updateData['penalty_type'] = $effectiveProduct->penalty_type;
                $updateData['penalty_amount'] = $effectiveProduct->penalty_amount;
                $updateData['penalty_frequency'] = $effectiveProduct->penalty_frequency;
                $updateData['interest_extension_penalty'] = $effectiveProduct->interest_extension_penalty;
            }
        } elseif (! empty($validated['loan_type'])) {
            $updateData['loan_type'] = $validated['loan_type'];
        }

        $actor = Auth::user();
        $addedCoMakerIds = [];
        if (array_key_exists('co_makers', $validated)) {
            abort_unless(
                $loan->loan_status === 'pending' && $loan->approved_at === null && $loan->disbursed_at === null,
                422,
                'Co-makers can only be updated while the loan is pending approval.'
            );

            $effectiveProduct ??= $loan->loan_product ? LoanProduct::where('code', $loan->loan_product)->first() : null;
            $coMakers = LoanCoMakers::validate(
                $validated['co_makers'] ?? [],
                $actor,
                (int) $loan->user_id,
                (int) ($effectiveProduct?->required_co_makers ?? 0)
            );
            $existingIds = $loan->groupMembers()->pluck('users.id')->map(fn ($id) => (int) $id)->all();
            $addedCoMakerIds = array_values(array_diff($coMakers, $existingIds));

            DB::transaction(function () use ($loan, $updateData, $coMakers) {
                $loan->update($updateData);
                $loan->groupMembers()->sync($coMakers);
            });
        } else {
            $loan->update($updateData);
        }

        $notifications = app(NotificationService::class);
        app(AuditLogService::class)->log('loan.updated', 'Loan record updated.', 'loan', $loan, $actor);
        $notifications->notifyLoanDetailsUpdated($loan);
        if ($addedCoMakerIds !== []) {
            $notifications->notifyCoMakers($loan, $addedCoMakerIds);
        }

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

    public function availableLoanOfficers(): JsonResponse
    {
        $user = Auth::user();
        abort_unless(
            $user && ($user->can('loans.assign') || $user->can('loans.review') || $user->can('loans.approve')),
            403
        );

        $officers = BranchScope::applyToUsers(
            User::query()->where('account_status', 'active')->where('is_officer', true),
            $user
        )
            ->with(['personalData', 'branch', 'roles'])
            ->get()
            ->filter(fn (User $candidate) => $candidate->hasRole('loan') || $candidate->can('loans.review'))
            ->values()
            ->map(fn (User $officer) => [
                'id' => $officer->id,
                'name' => $this->displayUserName($officer),
                'user_number' => $officer->user_number,
                'primary_role' => $officer->primary_role,
                'branch_id' => $officer->branch_id,
                'branch_name' => $officer->branch?->name,
            ]);

        return response()->json(['data' => $officers]);
    }

    public function assignLoanOfficer(Request $request, Loan $loan): JsonResponse
    {
        $actor = Auth::user();
        Gate::authorize('assign', $loan);
        abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be assigned.');

        $validated = $request->validate([
            'loan_officer_id' => 'required|integer|exists:users,id',
        ]);

        $officer = User::with('personalData')->findOrFail($validated['loan_officer_id']);
        abort_unless(! $officer->trashed() && $officer->account_status === 'active' && $officer->is_officer, 422, 'Select an active loan officer.');
        abort_if((int) $officer->id === (int) $loan->user_id, 422, 'A borrower cannot be assigned to review their own loan.');
        abort_unless($officer->hasRole('loan') || $officer->can('loans.review'), 422, 'Selected officer does not have loan review permissions.');
        abort_unless(BranchScope::canAccessBranch($officer, $loan->branch_id), 422, 'Selected loan officer cannot access this loan branch.');

        $transitionedToReview = false;

        DB::transaction(function () use ($loan, $officer, $actor, &$transitionedToReview) {
            $lockedLoan = Loan::whereKey($loan->id)->lockForUpdate()->firstOrFail();
            abort_unless($lockedLoan->loan_status === 'pending', 422, 'Only pending loan applications can be assigned.');

            $existingCheck = $lockedLoan->backgroundCheck()->first();
            abort_if($existingCheck && $existingCheck->isLocked(), 409, 'Background check is locked and cannot be reassigned.');

            $transitionedToReview = $lockedLoan->review_status === null;
            $updateData = [
                'assigned_loan_officer_id' => $officer->id,
                'assigned_by' => $actor->id,
                'assigned_at' => now(),
            ];

            if ($transitionedToReview) {
                $updateData['review_status'] = 'under_review';
                $updateData['reviewed_by'] = $officer->id;
                $updateData['reviewed_at'] = now();
            }

            $lockedLoan->update($updateData);

            if ($existingCheck) {
                $existingCheck->update(['conducted_by' => $officer->id]);
            } else {
                $hasCoMakers = $lockedLoan->groupMembers()->exists();
                $lockedLoan->backgroundCheck()->create([
                    'conducted_by' => $officer->id,
                    'checklist' => LoanBackgroundCheckCatalog::defaultChecklist($hasCoMakers),
                    'recommendation' => 'pending',
                ]);
            }
        });

        $loan->refresh();
        app(AuditLogService::class)->log(
            'loan.assigned',
            'Loan officer assigned for background check and review.',
            'loan',
            $loan,
            $actor,
            ['assigned_loan_officer_id' => $officer->id]
        );
        app(NotificationService::class)->notifyLoanAssignedToOfficer($loan, $officer);
        if ($transitionedToReview) {
            app(NotificationService::class)->notifyLoanUnderReview($loan);
        }

        return response()->json([
            'message' => 'Loan officer assigned.',
            'data' => $loan->fresh(['assignedLoanOfficer.personalData', 'backgroundCheck']),
        ]);
    }

    public function showBackgroundCheck(Loan $loan): JsonResponse
    {
        Gate::authorize('viewBackgroundCheck', $loan);

        return response()->json([
            'data' => $this->serializeBackgroundCheck($loan),
        ]);
    }

    public function saveBackgroundCheck(Request $request, Loan $loan): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('editBackgroundCheck', $loan);
        abort_unless($loan->loan_status === 'pending', 422, 'Background checks can only be edited on pending loan applications.');

        $this->assertCanEditAssignedLoan($loan, $user);

        $check = $this->persistBackgroundCheck($request, $loan, $user);

        app(AuditLogService::class)->log(
            'loan.background_check_saved',
            'Loan background check checklist updated.',
            'loan',
            $loan,
            $user,
            ['recommendation' => $check->recommendation]
        );

        return response()->json([
            'message' => 'Background check saved.',
            'data' => $this->serializeBackgroundCheck($loan->fresh()),
        ]);
    }

    public function uploadBackgroundCheckDocument(Request $request, Loan $loan): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('editBackgroundCheck', $loan);
        abort_unless($loan->loan_status === 'pending', 422, 'Background check documents can only be uploaded on pending loans.');
        $this->assertCanEditAssignedLoan($loan, $user);

        $existingCheck = $loan->backgroundCheck()->first();
        abort_if($existingCheck && $existingCheck->isLocked(), 409, 'This background check is locked after final decision.');

        $validated = $request->validate([
            'document' => ['required', 'file', 'mimes:jpg,jpeg,png,gif,webp,pdf', 'max:10240'],
            'checklist_item_key' => 'nullable|string|max:80',
            'caption' => 'nullable|string|max:255',
        ]);

        if (! $existingCheck) {
            $hasCoMakers = $loan->groupMembers()->exists();
            $existingCheck = $loan->backgroundCheck()->create([
                'conducted_by' => $user->id,
                'checklist' => LoanBackgroundCheckCatalog::defaultChecklist($hasCoMakers),
                'recommendation' => 'pending',
            ]);
        }

        if ($loan->review_status === null) {
            $loan->update([
                'review_status' => 'under_review',
                'reviewed_by' => $user->id,
                'reviewed_at' => now(),
                'assigned_loan_officer_id' => $loan->assigned_loan_officer_id ?? $user->id,
                'assigned_at' => $loan->assigned_at ?? now(),
            ]);
        }

        $upload = $validated['document'];
        $path = $upload->store('loan-ci-documents/'.$loan->id, 'local');

        $document = $existingCheck->documents()->create([
            'loan_id' => $loan->id,
            'checklist_item_key' => $validated['checklist_item_key'] ?? null,
            'caption' => isset($validated['caption']) ? trim($validated['caption']) : null,
            'original_name' => $upload->getClientOriginalName(),
            'storage_path' => $path,
            'mime_type' => $upload->getMimeType(),
            'file_size' => $upload->getSize(),
            'uploaded_by' => $user->id,
        ]);

        app(AuditLogService::class)->log(
            'loan.background_check_document_uploaded',
            'Background check evidence document uploaded.',
            'loan',
            $loan,
            $user,
            ['document_id' => $document->id, 'original_name' => $document->original_name]
        );

        return response()->json([
            'message' => 'Background check document uploaded.',
            'document' => $this->serializeBackgroundCheckDocument($loan, $document->load('uploadedBy.personalData')),
        ], 201);
    }

    public function downloadBackgroundCheckDocument(Request $request, Loan $loan, LoanBackgroundCheckDocument $document): StreamedResponse|Response
    {
        Gate::authorize('viewBackgroundCheck', $loan);
        abort_unless((int) $document->loan_id === (int) $loan->id, 404);

        $disposition = $request->query('disposition', 'inline');
        $asAttachment = $disposition === 'attachment' || $request->boolean('download');

        if (Storage::disk('local')->exists($document->storage_path)) {
            return $asAttachment
                ? Storage::disk('local')->download($document->storage_path, $document->original_name)
                : Storage::disk('local')->response($document->storage_path, $document->original_name);
        }

        abort(404, 'Background check document file not found.');
    }

    public function deleteBackgroundCheckDocument(Loan $loan, LoanBackgroundCheckDocument $document): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('editBackgroundCheck', $loan);
        abort_unless((int) $document->loan_id === (int) $loan->id, 404);
        abort_unless($loan->loan_status === 'pending', 422, 'Background check documents cannot be removed after a loan decision.');
        $this->assertCanEditAssignedLoan($loan, $user);

        $check = $loan->backgroundCheck()->first();
        abort_if($check && $check->isLocked(), 409, 'This background check is locked after final decision.');

        if (Storage::disk('local')->exists($document->storage_path)) {
            Storage::disk('local')->delete($document->storage_path);
        }

        $docId = $document->id;
        $docName = $document->original_name;
        $document->delete();

        app(AuditLogService::class)->log(
            'loan.background_check_document_deleted',
            'Background check evidence document removed.',
            'loan',
            $loan,
            $user,
            ['document_id' => $docId, 'original_name' => $docName]
        );

        return response()->json(['message' => 'Background check document removed.']);
    }

    public function review(Request $request, Loan $loan): JsonResponse
    {
        $user = Auth::user();
        Gate::authorize('review', $loan);

        $validated = $request->validate([
            'action' => 'required|in:start_review,endorse,reject,interview_complete,approve,return_for_review',
            'notes' => 'nullable|string|max:1000',
            'interview_schedule' => 'nullable|date|after:now',
        ]);

        $action = $validated['action'];

        switch ($action) {
            case 'start_review':
                abort_unless(
                    $user->can('loans.review') || $user->can('loans.update'),
                    403,
                    'You do not have permission to review loan applications.'
                );
                abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be reviewed.');
                abort_if(
                    $loan->assigned_loan_officer_id !== null
                    && (int) $loan->assigned_loan_officer_id !== (int) $user->id
                    && ! $user->can('loans.assign'),
                    409,
                    'This loan is already assigned to another loan officer.'
                );

                $wasUnderReview = $loan->review_status === 'under_review';
                $loan->update([
                    'review_status' => 'under_review',
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                    'assigned_loan_officer_id' => $loan->assigned_loan_officer_id ?? $user->id,
                    'assigned_at' => $loan->assigned_at ?? now(),
                ]);

                if (! $loan->backgroundCheck()->exists()) {
                    $hasCoMakers = $loan->groupMembers()->exists();
                    $loan->backgroundCheck()->create([
                        'conducted_by' => $loan->assigned_loan_officer_id ?? $user->id,
                        'checklist' => LoanBackgroundCheckCatalog::defaultChecklist($hasCoMakers),
                        'recommendation' => 'pending',
                    ]);
                }

                if (! $wasUnderReview) {
                    app(NotificationService::class)->notifyLoanUnderReview($loan);
                }
                break;

            case 'endorse':
                abort_unless(
                    $user->can('loans.review') || $user->can('loans.update'),
                    403,
                    'You do not have permission to mark loans for approval.'
                );
                abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be marked for approval.');
                abort_unless($loan->review_status === 'under_review', 422, 'Loan review must be started before marking for approval.');
                $this->assertCanEditAssignedLoan($loan, $user);

                if ($request->has('checklist')) {
                    $this->persistBackgroundCheck($request, $loan, $user);
                }

                $backgroundCheck = $loan->backgroundCheck()->first();
                if (! $backgroundCheck) {
                    return response()->json([
                        'message' => 'Complete the background check checklist before marking this loan for approval.',
                    ], 422);
                }

                abort_if($backgroundCheck->isLocked(), 409, 'This background check is locked after final decision.');

                $hasCoMakers = $loan->groupMembers()->exists();
                $blockers = LoanBackgroundCheckCatalog::endorsementBlockers(
                    $backgroundCheck->checklist ?? [],
                    $backgroundCheck->recommendation,
                    $backgroundCheck->conditions,
                    $hasCoMakers
                );

                if ($blockers !== []) {
                    return response()->json([
                        'message' => $blockers[0],
                        'errors' => ['background_check' => $blockers],
                    ], 422);
                }

                $loan->loadMissing('product');
                if ($loan->product?->requires_interview && $loan->interview_status !== 'completed' && ! $backgroundCheck->interview_conducted) {
                    return response()->json([
                        'message' => 'Applicant interview must be completed before marking for approval.',
                    ], 422);
                }

                $backgroundCheck->update([
                    'completed_at' => now(),
                    'conducted_by' => $user->id,
                ]);

                $loan->update([
                    'review_status' => 'endorsed_for_approval',
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                    'review_notes' => $validated['notes'] ?? $backgroundCheck->summary_notes ?? $loan->review_notes,
                ]);

                app(NotificationService::class)->notifyLoanEndorsedForApproval($loan);
                app(NotificationService::class)->notifyManagersLoanForApproval($loan);
                break;

            case 'reject':
                abort_unless(
                    $user->can('loans.reject') || $user->can('loans.review') || $user->can('loans.update') || $user->can('loans.approve'),
                    403,
                    'You do not have permission to reject loan applications.'
                );
                abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be rejected.');
                abort_if(
                    $loan->assigned_loan_officer_id !== null
                    && (int) $loan->assigned_loan_officer_id !== (int) $user->id
                    && ! $user->can('loans.assign')
                    && ! $user->can('loans.approve'),
                    409,
                    'This loan is assigned to another loan officer.'
                );

                $rejectionNotes = trim((string) ($validated['notes'] ?? ''));
                if (mb_strlen($rejectionNotes) < 10) {
                    return response()->json([
                        'message' => 'A rejection reason of at least 10 characters is required.',
                        'errors' => ['notes' => ['Rejection reason must be at least 10 characters.']],
                    ], 422);
                }

                // A review rejection is terminal for the application: move the
                // loan out of 'pending' so it stops counting as an open
                // application (review queue, eligibility checks, status pills).
                $loan->update([
                    'loan_status' => 'rejected',
                    'review_status' => 'review_rejected',
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                    'review_notes' => $rejectionNotes,
                ]);

                if ($backgroundCheck = $loan->backgroundCheck()->first()) {
                    $backgroundCheck->update([
                        'completed_at' => $backgroundCheck->completed_at ?? now(),
                        'locked_at' => $backgroundCheck->locked_at ?? now(),
                        'recommendation' => $backgroundCheck->recommendation === 'pending'
                            ? 'not_recommended'
                            : $backgroundCheck->recommendation,
                    ]);
                }

                app(NotificationService::class)->notifyLoanReviewRejected($loan, $rejectionNotes);
                break;

            case 'interview_complete':
                abort_unless(
                    $user->can('loans.review') || $user->can('loans.update'),
                    403,
                    'You do not have permission to record loan interviews.'
                );
                abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be updated.');
                $this->assertCanEditAssignedLoan($loan, $user);

                $loanUpdate = [
                    'interview_status' => 'completed',
                    'interview_officer_id' => $user->id,
                    'interview_notes' => $validated['notes'] ?? $loan->interview_notes,
                    'reviewed_by' => $user->id,
                    'reviewed_at' => now(),
                ];
                if ($validated['interview_schedule'] ?? null) {
                    $loanUpdate['interview_schedule'] = $validated['interview_schedule'];
                }
                $loan->update($loanUpdate);

                $hasCoMakers = $loan->groupMembers()->exists();
                $backgroundCheck = $loan->backgroundCheck()->first();
                if (! $backgroundCheck) {
                    $checklist = LoanBackgroundCheckCatalog::defaultChecklist($hasCoMakers);
                    foreach ($checklist as &$item) {
                        if ($item['key'] === 'interview_conducted') {
                            $item['status'] = 'verified';
                        }
                    }
                    unset($item);

                    $loan->backgroundCheck()->create([
                        'conducted_by' => $user->id,
                        'checklist' => $checklist,
                        'interview_conducted' => true,
                        'interview_date' => now(),
                        'interview_notes' => $validated['notes'] ?? null,
                        'recommendation' => 'pending',
                    ]);
                } elseif (! $backgroundCheck->isLocked()) {
                    $checklist = LoanBackgroundCheckCatalog::hydrateChecklist($backgroundCheck->checklist, $hasCoMakers);
                    foreach ($checklist as &$item) {
                        if ($item['key'] === 'interview_conducted' && $item['status'] === 'pending') {
                            $item['status'] = 'verified';
                        }
                    }
                    unset($item);

                    $backgroundCheck->update([
                        'checklist' => $checklist,
                        'interview_conducted' => true,
                        'interview_date' => $backgroundCheck->interview_date ?? now(),
                        'interview_notes' => $validated['notes'] ?? $backgroundCheck->interview_notes,
                    ]);
                }

                app(NotificationService::class)->notifyLoanInterviewCompleted($loan);
                break;

            case 'approve':
                Gate::authorize('finalApprove', $loan);
                abort_unless($loan->loan_status === 'pending', 422, 'Only pending loan applications can be approved.');
                if ($loan->review_status !== 'endorsed_for_approval') {
                    return response()->json(['message' => 'Loan must be endorsed before it can be approved.'], 422);
                }

                $loan->update([
                    'loan_status' => 'approved',
                    'approved_by' => $user->id,
                    'approved_at' => now(),
                    'due_date' => null,
                ]);

                if ($backgroundCheck = $loan->backgroundCheck()->first()) {
                    $backgroundCheck->update([
                        'completed_at' => $backgroundCheck->completed_at ?? now(),
                        'locked_at' => $backgroundCheck->locked_at ?? now(),
                    ]);
                }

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

                if (($backgroundCheck = $loan->backgroundCheck()->first()) && ! $backgroundCheck->isLocked()) {
                    $backgroundCheck->update(['completed_at' => null]);
                }

                app(NotificationService::class)->notifyLoanReturnedForReview($loan, $validated['notes'] ?? null);
                app(NotificationService::class)->notifyLoanReturnedToOfficer($loan, $validated['notes'] ?? null);
                break;
        }

        app(AuditLogService::class)->log('loan.review', "Loan review action: {$action}", 'loan', $loan, $user);

        return response()->json(['message' => "Loan review action '{$action}' processed.", 'data' => $loan->fresh()]);
    }

    private function assertCanEditAssignedLoan(Loan $loan, User $actor): void
    {
        if (
            $loan->assigned_loan_officer_id !== null
            && (int) $loan->assigned_loan_officer_id !== (int) $actor->id
            && ! $actor->can('loans.assign')
        ) {
            abort(409, 'This loan is assigned to another loan officer.');
        }
    }

    private function persistBackgroundCheck(Request $request, Loan $loan, User $actor): LoanBackgroundCheck
    {
        $validated = $request->validate([
            'checklist' => 'required|array',
            'checklist.*.key' => 'required|string',
            'checklist.*.status' => 'required|in:pending,verified,failed,not_applicable',
            'checklist.*.remarks' => 'nullable|string|max:500',
            'interview_conducted' => 'nullable|boolean',
            'interview_date' => 'nullable|date',
            'interview_notes' => 'nullable|string|max:2000',
            'residence_verified_at' => 'nullable|date',
            'recommendation' => 'nullable|in:pending,recommended,recommended_with_conditions,not_recommended',
            'conditions' => 'nullable|string|max:2000',
            'summary_notes' => 'nullable|string|max:2000',
        ]);

        return DB::transaction(function () use ($loan, $actor, $validated) {
            $lockedLoan = Loan::whereKey($loan->id)->lockForUpdate()->firstOrFail();
            $existing = $lockedLoan->backgroundCheck()->lockForUpdate()->first();
            abort_if($existing && $existing->isLocked(), 409, 'This background check is locked after final decision.');

            $hasCoMakers = $lockedLoan->groupMembers()->exists();
            $checklist = LoanBackgroundCheckCatalog::normalizeChecklist($validated['checklist'], $hasCoMakers);

            $explicitInterview = array_key_exists('interview_conducted', $validated)
                ? (bool) $validated['interview_conducted']
                : null;

            $interviewItemStatus = collect($checklist)->firstWhere('key', 'interview_conducted')['status'] ?? 'pending';
            if ($explicitInterview === true && $interviewItemStatus === 'pending') {
                foreach ($checklist as &$item) {
                    if ($item['key'] === 'interview_conducted') {
                        $item['status'] = 'verified';
                    }
                }
                unset($item);
                $interviewItemStatus = 'verified';
            }

            $interviewConducted = $explicitInterview ?? ($interviewItemStatus === 'verified');
            if ($interviewItemStatus === 'verified') {
                $interviewConducted = true;
            }

            $addressItemStatus = collect($checklist)->firstWhere('key', 'declared_address_verified')['status'] ?? 'pending';
            $residenceVerifiedAt = $addressItemStatus === 'verified'
                ? ($validated['residence_verified_at'] ?? $existing?->residence_verified_at ?? now())
                : null;

            $interviewDate = $interviewConducted
                ? ($validated['interview_date'] ?? $existing?->interview_date ?? now())
                : ($validated['interview_date'] ?? $existing?->interview_date);

            $interviewNotes = array_key_exists('interview_notes', $validated)
                ? ($validated['interview_notes'] !== null ? trim($validated['interview_notes']) : null)
                : $existing?->interview_notes;

            $recommendation = $validated['recommendation'] ?? $existing?->recommendation ?? 'pending';
            $conditions = array_key_exists('conditions', $validated)
                ? ($validated['conditions'] !== null ? trim($validated['conditions']) : null)
                : $existing?->conditions;
            $summaryNotes = array_key_exists('summary_notes', $validated)
                ? ($validated['summary_notes'] !== null ? trim($validated['summary_notes']) : null)
                : $existing?->summary_notes;

            $payload = [
                'conducted_by' => $actor->id,
                'checklist' => $checklist,
                'interview_conducted' => $interviewConducted,
                'interview_date' => $interviewDate,
                'interview_notes' => $interviewNotes,
                'residence_verified_at' => $residenceVerifiedAt,
                'recommendation' => $recommendation,
                'conditions' => $conditions,
                'summary_notes' => $summaryNotes,
            ];

            if ($existing) {
                $existing->update($payload);
                $check = $existing->fresh();
            } else {
                $check = $lockedLoan->backgroundCheck()->create($payload);
            }

            $loanUpdates = [];
            if ($lockedLoan->review_status === null) {
                $loanUpdates['review_status'] = 'under_review';
                $loanUpdates['reviewed_by'] = $actor->id;
                $loanUpdates['reviewed_at'] = now();
                $loanUpdates['assigned_loan_officer_id'] = $lockedLoan->assigned_loan_officer_id ?? $actor->id;
                $loanUpdates['assigned_at'] = $lockedLoan->assigned_at ?? now();
            }

            if ($interviewConducted && $lockedLoan->interview_status !== 'completed') {
                $loanUpdates['interview_status'] = 'completed';
                $loanUpdates['interview_officer_id'] = $actor->id;
            }
            if ($interviewNotes !== null && $interviewNotes !== '') {
                $loanUpdates['interview_notes'] = $interviewNotes;
            }

            if ($loanUpdates !== []) {
                $lockedLoan->update($loanUpdates);
            }

            return $check;
        });
    }

    private function serializeBackgroundCheck(Loan $loan): array
    {
        $loan->loadMissing([
            'backgroundCheck.conductedBy.personalData',
            'backgroundCheck.documents.uploadedBy.personalData',
            'groupMembers',
        ]);

        $hasCoMakers = $loan->groupMembers->isNotEmpty();
        $bg = $loan->backgroundCheck;
        $checklist = LoanBackgroundCheckCatalog::hydrateChecklist($bg?->checklist, $hasCoMakers);
        $summary = LoanBackgroundCheckCatalog::summarize(
            $checklist,
            $bg?->recommendation,
            $bg?->conditions,
            $hasCoMakers,
            (bool) $bg?->isLocked()
        );

        return [
            'id' => $bg?->id,
            'loan_id' => $loan->id,
            'exists' => $bg !== null,
            'conducted_by' => $bg?->conductedBy ? [
                'id' => $bg->conducted_by,
                'name' => $this->displayUserName($bg->conductedBy),
                'user_number' => $bg->conductedBy->user_number,
            ] : null,
            'checklist' => $checklist,
            'summary' => $summary,
            'interview_conducted' => (bool) ($bg?->interview_conducted ?? ($loan->interview_status === 'completed')),
            'interview_date' => $bg?->interview_date?->toISOString(),
            'interview_notes' => $bg?->interview_notes ?? $loan->interview_notes,
            'residence_verified_at' => $bg?->residence_verified_at?->toISOString(),
            'recommendation' => $bg?->recommendation ?? 'pending',
            'conditions' => $bg?->conditions,
            'summary_notes' => $bg?->summary_notes,
            'completed_at' => $bg?->completed_at?->toISOString(),
            'locked_at' => $bg?->locked_at?->toISOString(),
            'is_locked' => (bool) $bg?->isLocked(),
            'documents' => $bg
                ? $bg->documents->map(fn (LoanBackgroundCheckDocument $doc) => $this->serializeBackgroundCheckDocument($loan, $doc))->values()->all()
                : [],
        ];
    }

    private function serializeBackgroundCheckDocument(Loan $loan, LoanBackgroundCheckDocument $document): array
    {
        return [
            'id' => $document->id,
            'loan_background_check_id' => $document->loan_background_check_id,
            'checklist_item_key' => $document->checklist_item_key,
            'caption' => $document->caption,
            'original_name' => $document->original_name,
            'mime_type' => $document->mime_type,
            'file_size' => $document->file_size,
            'uploaded_by' => $document->uploadedBy ? $this->displayUserName($document->uploadedBy) : null,
            'uploaded_at' => $document->created_at?->toISOString(),
            'url' => route('loans.background-check.documents.download', ['loan' => $loan->id, 'document' => $document->id], false),
        ];
    }

    private function displayUserName(User $user): string
    {
        $user->loadMissing('personalData');
        $name = trim(($user->personalData?->first_name ?? '').' '.($user->personalData?->last_name ?? ''));

        return $name !== '' ? $name : ($user->user_number ?: $user->email ?: "Officer #{$user->id}");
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
