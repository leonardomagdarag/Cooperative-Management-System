import CoMakerList from '../../components/loans/CoMakerList';
import BackgroundCheckReport, { type BackgroundCheckItem } from '../../components/loans/BackgroundCheckReport';
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useToast } from '../../contexts/ToastContext';
import { useAuth } from '../../contexts/AuthContext';
import { useOptionalTutorial } from '../../contexts/TutorialContext';
import Modal from '../../components/ui/Modal';
import ReasonSelector from '../../components/ui/ReasonSelector';
import { LOAN_REJECTION_REASONS } from '../../lib/reasonOptions';

const peso = (n: number | string) => `₱${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtDate = (iso?: string) => new Date(iso ?? new Date()).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const toDatetimeLocalValue = (iso?: string | null): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const statusPill = (s: string | null): string => {
    switch (s) {
        case 'under_review': return 'bg-brand-50 text-brand-700 border-brand-200';
        case 'endorsed_for_approval': return 'bg-blue-50 text-blue-700 border-blue-200';
        case 'review_rejected': return 'bg-red-50 text-red-700 border-red-200';
        default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
};

const fallbackLabel = (s: string | null): string => {
    switch (s) {
        case 'under_review': return 'Under Review';
        case 'endorsed_for_approval': return 'For Approval';
        case 'review_rejected': return 'Review Rejected';
        default: return 'Awaiting Assignment';
    }
};

type QueueFilter = 'all' | 'unassigned' | 'under_review' | 'endorsed_for_approval';

export default function LoanReviewModal({ onComplete, onRequestClose }: { onComplete: () => void; onRequestClose: () => void }) {
    const queryClient = useQueryClient();
    const { addToast } = useToast();
    const { user } = useAuth();
    const tutorial = useOptionalTutorial();
    const perms = user?.permissions || [];
    const canReview = perms.includes('loans.review') || perms.includes('loans.update');
    const canAssign = perms.includes('loans.assign');
    const canFinalApprove = perms.includes('loans.approve');
    const canReject = perms.includes('loans.reject') || canReview || canFinalApprove;
    const isLoanReviewerRole = perms.includes('loans.review');

    const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
    const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);

    const [selectedLoanId, setSelectedLoanId] = useState<number | null>(null);
    const [showRejectBox, setShowRejectBox] = useState(false);
    const [loanReviewNotes, setLoanReviewNotes] = useState('');
    const [rejectOtherIncomplete, setRejectOtherIncomplete] = useState(false);
    const [notesError, setNotesError] = useState('');
    const [selectedOfficerId, setSelectedOfficerId] = useState<string>('');

    // Interactive CI form state
    const [checklist, setChecklist] = useState<BackgroundCheckItem[]>([]);
    const [interviewConducted, setInterviewConducted] = useState(false);
    const [interviewDate, setInterviewDate] = useState('');
    const [interviewNotes, setInterviewNotes] = useState('');
    const [recommendation, setRecommendation] = useState<'pending' | 'recommended' | 'recommended_with_conditions' | 'not_recommended'>('pending');
    const [conditions, setConditions] = useState('');
    const [summaryNotes, setSummaryNotes] = useState('');
    const [serverBlockers, setServerBlockers] = useState<string[]>([]);

    // CI evidence upload state
    const [docItemKey, setDocItemKey] = useState('');
    const [docCaption, setDocCaption] = useState('');
    const [docFile, setDocFile] = useState<File | null>(null);

    const { data, isLoading } = useQuery({
        queryKey: ['reviewable-loans'],
        queryFn: () => api.get('/api/loans?loan_status=pending&per_page=50'),
    });
    const { data: detailData, isLoading: detailLoading, dataUpdatedAt: detailUpdatedAt } = useQuery({
        queryKey: ['loan-detail', selectedLoanId],
        queryFn: () => api.get(`/api/loans/${selectedLoanId}`),
        enabled: selectedLoanId !== null,
    });
    const { data: officersData } = useQuery({
        queryKey: ['available-loan-officers'],
        queryFn: () => api.get('/api/loans/loan-officers'),
        enabled: canAssign,
    });

    const loanOfficers: any[] = officersData?.data?.data ?? [];
    const allPendingLoans: any[] = (data?.data?.data ?? []).filter(
        (l: any) => l.review_status === null || l.review_status === 'under_review' || l.review_status === 'endorsed_for_approval',
    );

    const filteredLoans = useMemo(() => {
        return allPendingLoans.filter((l: any) => {
            if (queueFilter === 'unassigned' && l.review_status !== null) return false;
            if (queueFilter === 'under_review' && l.review_status !== 'under_review') return false;
            if (queueFilter === 'endorsed_for_approval' && l.review_status !== 'endorsed_for_approval') return false;
            if (assignedToMeOnly && Number(l.assigned_loan_officer_id) !== Number(user?.id)) return false;
            return true;
        });
    }, [allPendingLoans, queueFilter, assignedToMeOnly, user?.id]);

    const selectedLoan = selectedLoanId
        ? { ...(allPendingLoans.find((l: any) => l.id === selectedLoanId) ?? {}), ...(detailData?.data ?? {}) }
        : null;

    // LoanController::show returns reviewed_by as { id, name } | null while index returns an id
    const reviewerId = typeof selectedLoan?.reviewed_by === 'object' && selectedLoan?.reviewed_by !== null
        ? Number(selectedLoan.reviewed_by.id)
        : Number(selectedLoan?.reviewed_by ?? 0);
    const isCurrentReviewer = Boolean(
        selectedLoan && user && reviewerId > 0 && reviewerId === Number(user.id) && !(user.primary_role === 'chairman' && canFinalApprove),
    );

    const assignedOfficerId = Number(selectedLoan?.assigned_loan_officer_id ?? selectedLoan?.assigned_loan_officer?.id ?? 0);
    const isAssignedToOther = Boolean(assignedOfficerId > 0 && user && assignedOfficerId !== Number(user.id));
    const canEditCi = Boolean(
        canReview
        && selectedLoan?.loan_status === 'pending'
        && !selectedLoan?.background_check?.is_locked
        && (!isAssignedToOther || canAssign),
    );

    useEffect(() => {
        if (!detailData?.data || !selectedLoanId) return;
        const loanDetail = detailData.data;
        const bg = loanDetail.background_check;
        setSelectedOfficerId(loanDetail.assigned_loan_officer_id ? String(loanDetail.assigned_loan_officer_id) : '');
        if (bg) {
            setChecklist(Array.isArray(bg.checklist) ? bg.checklist : []);
            setInterviewConducted(Boolean(bg.interview_conducted));
            setInterviewDate(toDatetimeLocalValue(bg.interview_date));
            setInterviewNotes(bg.interview_notes ?? '');
            setRecommendation(bg.recommendation ?? 'pending');
            setConditions(bg.conditions ?? '');
            setSummaryNotes(bg.summary_notes ?? '');
        } else {
            setChecklist([]);
            setInterviewConducted(false);
            setInterviewDate('');
            setInterviewNotes('');
            setRecommendation('pending');
            setConditions('');
            setSummaryNotes('');
        }
        setServerBlockers([]);
    }, [selectedLoanId, detailUpdatedAt]);

    const invalidateLoanQueries = () => {
        queryClient.invalidateQueries({ queryKey: ['reviewable-loans'] });
        queryClient.invalidateQueries({ queryKey: ['loan-detail'] });
        queryClient.invalidateQueries({ queryKey: ['loans'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['overview-loan'] });
    };

    const assignMutation = useMutation({
        mutationFn: ({ loanId, loanOfficerId }: { loanId: number; loanOfficerId: number }) =>
            api.post(`/api/loans/${loanId}/assign`, { loan_officer_id: loanOfficerId }),
        onSuccess: () => {
            invalidateLoanQueries();
            addToast('Loan officer assigned.', 'success');
        },
        onError: (err: any) => addToast(err.response?.data?.message || 'Failed to assign loan officer', 'error'),
    });

    const saveCiMutation = useMutation({
        mutationFn: (loanId: number) =>
            api.put(`/api/loans/${loanId}/background-check`, {
                checklist: checklist.map(item => ({
                    key: item.key,
                    status: item.status,
                    remarks: item.remarks || null,
                })),
                interview_conducted: interviewConducted,
                interview_date: interviewDate || null,
                interview_notes: interviewNotes.trim() || null,
                recommendation,
                conditions: conditions.trim() || null,
                summary_notes: summaryNotes.trim() || null,
            }),
        onSuccess: () => {
            setServerBlockers([]);
            invalidateLoanQueries();
            addToast('Background check draft saved.', 'success');
        },
        onError: (err: any) => addToast(err.response?.data?.message || 'Failed to save background check', 'error'),
    });

    const uploadCiDocMutation = useMutation({
        mutationFn: ({ loanId, file, itemKey, caption }: { loanId: number; file: File; itemKey: string; caption: string }) => {
            const fd = new FormData();
            fd.append('document', file);
            if (itemKey) fd.append('checklist_item_key', itemKey);
            if (caption.trim()) fd.append('caption', caption.trim());
            return api.post(`/api/loans/${loanId}/background-check/documents`, fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
        },
        onSuccess: () => {
            setDocFile(null);
            setDocCaption('');
            setDocItemKey('');
            invalidateLoanQueries();
            addToast('Background check evidence uploaded.', 'success');
        },
        onError: (err: any) => addToast(err.response?.data?.message || 'Upload failed', 'error'),
    });

    const deleteCiDocMutation = useMutation({
        mutationFn: ({ loanId, docId }: { loanId: number; docId: number }) =>
            api.delete(`/api/loans/${loanId}/background-check/documents/${docId}`),
        onSuccess: () => {
            invalidateLoanQueries();
            addToast('Evidence document removed.', 'success');
        },
        onError: (err: any) => addToast(err.response?.data?.message || 'Failed to delete document', 'error'),
    });

    const reviewMutation = useMutation({
        mutationFn: ({ loanId, payload }: { loanId: number; payload: Record<string, any> }) =>
            api.post(`/api/loans/${loanId}/review`, payload),
        onSuccess: (_, variables) => {
            invalidateLoanQueries();
            setServerBlockers([]);
            const action = variables.payload.action;
            const successMessages: Record<string, string> = {
                start_review: 'Loan review started and assigned to you.',
                interview_complete: 'Interview marked as completed.',
                endorse: 'Application marked for approval and sent to General Manager.',
                approve: 'Loan application approved.',
                return_for_review: 'Loan returned to Loan Officer for further investigation.',
                reject: 'Loan application rejected.',
            };
            addToast(successMessages[action] || 'Loan review action processed', 'success');
            if (['approve', 'reject', 'return_for_review', 'endorse'].includes(action)) {
                backToList();
                return;
            }
            setShowRejectBox(false);
            setLoanReviewNotes('');
            setNotesError('');
        },
        onError: (err: any) => {
            const blockers = err.response?.data?.errors?.background_check;
            if (Array.isArray(blockers)) {
                setServerBlockers(blockers);
            }
            addToast(err.response?.data?.message || 'Failed to process review action', 'error');
        },
    });

    const backToList = () => {
        setSelectedLoanId(null);
        setShowRejectBox(false);
        setLoanReviewNotes('');
        setRejectOtherIncomplete(false);
        setNotesError('');
        setServerBlockers([]);
        setDocFile(null);
        setDocCaption('');
        setDocItemKey('');
    };

    const updateChecklistItem = (key: string, patch: Partial<BackgroundCheckItem>) => {
        setServerBlockers([]);
        setChecklist(prev => prev.map(item => (item.key === key ? { ...item, ...patch } : item)));
        if (key === 'interview_conducted' && patch.status) {
            setInterviewConducted(patch.status === 'verified');
        }
    };

    const clientBlockers = useMemo(() => {
        if (!selectedLoan || selectedLoan.review_status !== 'under_review') return [];
        const blockers: string[] = [];
        let hasFailed = false;
        for (const item of checklist) {
            if (item.required && (item.status === 'pending' || item.status === 'not_applicable')) {
                blockers.push(`${item.label} must be verified or checked before marking for approval.`);
            } else if (!item.required && item.status === 'pending') {
                blockers.push(`${item.label} must be completed or marked N/A.`);
            }
            if (item.status === 'failed') {
                hasFailed = true;
                if (!item.remarks?.trim()) {
                    blockers.push(`${item.label} is marked failed and requires remarks.`);
                }
            }
        }
        if (!['recommended', 'recommended_with_conditions'].includes(recommendation)) {
            blockers.push("Select 'Recommended' or 'Recommended with Conditions' before marking for approval.");
        }
        if (hasFailed && recommendation !== 'recommended_with_conditions') {
            blockers.push("Applications with failed checks must be 'Recommended with Conditions' (with explicit conditions) or rejected.");
        }
        if (recommendation === 'recommended_with_conditions' && conditions.trim().length < 10) {
            blockers.push('Conditions (at least 10 characters) are required when recommending with conditions.');
        }
        return blockers;
    }, [selectedLoan, checklist, recommendation, conditions]);

    const handleRejectConfirm = () => {
        if (!selectedLoan) return;
        if (rejectOtherIncomplete) {
            setNotesError('Please specify the other rejection reason.');
            return;
        }
        if (loanReviewNotes.trim().length < 10) {
            setNotesError('Rejection reason must be at least 10 characters.');
            return;
        }
        reviewMutation.mutate({
            loanId: selectedLoan.id,
            payload: { action: 'reject', notes: loanReviewNotes.trim() },
        });
    };

    const handleEndorse = () => {
        if (!selectedLoan) return;
        reviewMutation.mutate({
            loanId: selectedLoan.id,
            payload: {
                action: 'endorse',
                notes: summaryNotes.trim() || undefined,
                checklist: checklist.map(item => ({
                    key: item.key,
                    status: item.status,
                    remarks: item.remarks || null,
                })),
                interview_conducted: interviewConducted,
                interview_date: interviewDate || null,
                interview_notes: interviewNotes.trim() || null,
                recommendation,
                conditions: conditions.trim() || null,
                summary_notes: summaryNotes.trim() || null,
            },
        });
    };

    const startReview = () => {
        if (!selectedLoan) return;
        reviewMutation.mutate({ loanId: selectedLoan.id, payload: { action: 'start_review' } });
    };

    const interviewLabel = (l: any) =>
        l.interview_status ? capitalize(String(l.interview_status).replace(/_/g, ' ')) : 'Pending';

    const memberLoans = [
        ...(selectedLoan?.borrower?.active_loans ?? []).map((loan: any) => ({ ...loan, review_status: 'active' })),
        ...(selectedLoan?.borrower?.previous_loans ?? []).map((loan: any) => ({ ...loan, review_status: 'paid_off' })),
    ];

    const displayedBlockers = serverBlockers.length > 0 ? serverBlockers : clientBlockers;

    return (
        <Modal
            open={true}
            onClose={onRequestClose}
            title={selectedLoanId ? 'Loan Application Detail' : 'Loan Application Review'}
            size="2xl"
            bodyClassName="p-0 bg-slate-50"
            headerClassName="bg-white border-b border-slate-200 p-6"
            header={
                <div className="flex items-center justify-between p-6 bg-white border-b border-slate-200">
                    <div className="flex items-center gap-4">
                        {selectedLoanId && (
                            <button onClick={backToList} className="text-slate-700 hover:text-slate-900 transition-colors" aria-label="Back to loan review list">
                                <i className="fas fa-arrow-left text-lg"></i>
                            </button>
                        )}
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">{selectedLoanId ? 'Loan Application & CI Review' : 'Loan Application Review'}</h2>
                            <p className="text-sm text-slate-700 mt-1">
                                {selectedLoanId ? 'Assign a Loan Officer, complete background check, or issue final approval' : `${filteredLoans.length} of ${allPendingLoans.length} pending application(s)`}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {tutorial && (
                            <button
                                type="button"
                                onClick={e => {
                                    e.stopPropagation();
                                    tutorial.openDrawer('current', 'modal-loan-review');
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 transition-colors cursor-pointer"
                                aria-label="Quick Guide & Tutorials"
                                title="Quick Guide & Tutorials"
                            >
                                <i className="fas fa-question-circle text-base" aria-hidden="true" />
                            </button>
                        )}
                        <button type="button" onClick={onRequestClose} className="text-slate-600 hover:text-slate-900 cursor-pointer" aria-label="Close modal">
                            <i className="fas fa-times text-xl"></i>
                        </button>
                    </div>
                </div>
            }
        >
            <div className="p-6">
                {isLoading ? (
                    <div className="space-y-4">
                        {[...Array(3)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200" />)}
                    </div>
                ) : !selectedLoanId ? (
                    <div className="space-y-4">
                        <div data-tour="lr-filters" className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3">
                            <div className="flex flex-wrap gap-2">
                                {([
                                    ['all', 'All'],
                                    ['unassigned', 'Awaiting Assignment'],
                                    ['under_review', 'Under Review'],
                                    ['endorsed_for_approval', 'For Approval'],
                                ] as const).map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setQueueFilter(key)}
                                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${queueFilter === key ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                            {isLoanReviewerRole && (
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={assignedToMeOnly}
                                        onChange={e => setAssignedToMeOnly(e.target.checked)}
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    Assigned to Me
                                </label>
                            )}
                        </div>

                        {filteredLoans.length > 0 ? (
                            <div data-tour="lr-queue" className="space-y-3">
                                {filteredLoans.map((loan: any) => {
                                    const ciSummary = loan.background_check_summary;
                                    return (
                                        <div key={loan.id} className="bg-white border border-slate-200 rounded-xl p-5 hover:border-brand-300 transition-all shadow-sm">
                                            <div className="flex flex-wrap items-start justify-between gap-4">
                                                <div className="flex items-start gap-4 min-w-0 flex-1">
                                                    <div className="w-12 h-12 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center shrink-0">
                                                        <i className="fas fa-file-contract text-slate-700 text-xl"></i>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2 mb-1">
                                                            <span className="font-bold text-slate-900">{loan.loan_number}</span>
                                                            <span className={`px-2 py-0.5 text-[10px] uppercase tracking-wider font-bold rounded-full border ${statusPill(loan.review_status)}`}>
                                                                {loan.review_status_label ?? fallbackLabel(loan.review_status)}
                                                            </span>
                                                            {loan.assigned_loan_officer ? (
                                                                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                                                                    Assigned: {loan.assigned_loan_officer.name}
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                                                    Unassigned
                                                                </span>
                                                            )}
                                                            {ciSummary && (
                                                                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${ciSummary.failed_count > 0 ? 'bg-red-50 text-red-800 border-red-200' : ciSummary.is_complete ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                                                                    CI: {ciSummary.verified_count}/{ciSummary.total_required}
                                                                    {ciSummary.failed_count > 0 ? ` (${ciSummary.failed_count} failed)` : ciSummary.is_complete ? ' ✓' : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm text-slate-700 font-medium">
                                                            {loan.borrower?.name ?? 'Unknown'}
                                                            <span className="text-slate-700 font-normal ml-1">({loan.borrower?.user_number ?? 'N/A'})</span>
                                                        </p>
                                                        <p className="text-xs text-slate-700 mt-1">
                                                            {capitalize(loan.loan_type)} Loan · {peso(loan.loan_amount)} · Applied {loan.applied_at ? fmtDate(loan.applied_at) : 'N/A'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button data-tour="lr-review-btn" onClick={() => setSelectedLoanId(loan.id)}
                                                    className="px-4 py-2 bg-white text-slate-700 border border-slate-300 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors shrink-0 shadow-sm">
                                                    <i className="fas fa-eye mr-1.5"></i>Review
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
                                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <i className="fas fa-clipboard-check text-slate-600 text-3xl"></i>
                                </div>
                                <h4 className="text-lg font-bold text-slate-900 mb-1">No Matching Applications</h4>
                                <p className="text-slate-700 mb-6 text-sm">No pending loan applications match the current filter.</p>
                                <button type="button" onClick={onComplete} className="ui-btn ui-btn-secondary">
                                    Close Modal
                                </button>
                            </div>
                        )}
                    </div>
                ) : detailLoading ? (
                    <div className="space-y-4">
                        {[...Array(3)].map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-200" />)}
                    </div>
                ) : !selectedLoan ? (
                    <div className="text-center py-12">
                        <p className="text-slate-700">Loan not found. It may have been updated.</p>
                        <button onClick={backToList} className="mt-4 text-brand-600 hover:underline">← Back to list</button>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div data-tour="lr-detail-summary" className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                            <div className="flex flex-wrap items-start justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                                <div>
                                    <h4 className="text-lg font-bold text-slate-900">{selectedLoan.loan_number}</h4>
                                    <p className="text-sm text-slate-600 mt-0.5">
                                        {selectedLoan.borrower?.name ?? 'Unknown'} ({selectedLoan.borrower?.user_number ?? 'N/A'})
                                    </p>
                                    <p className="text-xs text-slate-600 mt-1">
                                        Assigned Loan Officer:{' '}
                                        <strong className="text-slate-900">{selectedLoan.assigned_loan_officer?.name || 'Unassigned'}</strong>
                                        {selectedLoan.next_approver && (
                                            <span className="ml-2 text-slate-500">· Next stage: <strong>{selectedLoan.next_approver}</strong></span>
                                        )}
                                    </p>
                                </div>
                                <span className={`px-3 py-1 text-[10px] uppercase tracking-wider font-bold rounded-full border ${statusPill(selectedLoan.review_status)}`}>
                                    {selectedLoan.review_status_label ?? fallbackLabel(selectedLoan.review_status)}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-4 text-sm">
                                <div>
                                    <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Loan Type</p>
                                    <p className="font-medium text-slate-900 mt-0.5">{capitalize(selectedLoan.loan_type)}</p>
                                </div>
                                <div>
                                    <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Amount</p>
                                    <p className="font-medium text-slate-900 mt-0.5">{peso(selectedLoan.loan_amount)}</p>
                                </div>
                                <div>
                                    <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Term / Freq</p>
                                    <p className="font-medium text-slate-900 mt-0.5">{selectedLoan.term_months}mo · {capitalize(selectedLoan.payment_frequency)}</p>
                                </div>
                                <div>
                                    <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Applied On</p>
                                    <p className="font-medium text-slate-900 mt-0.5">{selectedLoan.applied_at ? fmtDate(selectedLoan.applied_at) : '—'}</p>
                                </div>
                            </div>

                            {canAssign && selectedLoan.loan_status === 'pending' && !selectedLoan.background_check?.is_locked && (
                                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-end gap-3">
                                    <div className="flex-1 min-w-52">
                                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                                            {selectedLoan.assigned_loan_officer_id ? 'Reassign Loan Officer' : 'Assign Loan Officer'}
                                        </label>
                                        <select
                                            value={selectedOfficerId}
                                            onChange={e => setSelectedOfficerId(e.target.value)}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                        >
                                            <option value="">Select a Loan Officer...</option>
                                            {loanOfficers.map(officer => (
                                                <option key={officer.id} value={String(officer.id)}>
                                                    {officer.name} ({officer.user_number}){officer.branch_name ? ` — ${officer.branch_name}` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={!selectedOfficerId || assignMutation.isPending}
                                        onClick={() => assignMutation.mutate({ loanId: selectedLoan.id, loanOfficerId: Number(selectedOfficerId) })}
                                        className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50"
                                    >
                                        {assignMutation.isPending ? 'Assigning...' : selectedLoan.assigned_loan_officer_id ? 'Reassign Officer' : 'Assign Officer'}
                                    </button>
                                </div>
                            )}

                            <div className="mt-4 pt-4 border-t border-slate-100 rounded-lg bg-slate-50 p-3.5">
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                                    <i className="fas fa-map-marker-alt mr-1.5 text-brand-600" aria-hidden="true"></i>
                                    Declared Residence & Contact
                                </p>
                                <p className="text-sm font-medium text-slate-900">
                                    {selectedLoan.borrower?.address?.full_address || 'No residential address on file.'}
                                </p>
                                <p className="text-xs text-slate-600 mt-1">
                                    Phone: {selectedLoan.borrower?.phone || 'Not on file'} · Email: {selectedLoan.borrower?.email || 'Not on file'}
                                </p>
                            </div>

                            {selectedLoan.interview_schedule && (
                                <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Interview Scheduled</p>
                                        <p className="font-medium text-slate-900 mt-0.5">{fmtDateTime(selectedLoan.interview_schedule)}</p>
                                    </div>
                                    <div>
                                        <p className="text-slate-700 text-xs uppercase tracking-wider font-semibold">Interview Status</p>
                                        <p className="font-medium text-slate-900 mt-0.5">{interviewLabel(selectedLoan)}</p>
                                    </div>
                                </div>
                            )}

                            <section className="mt-4 border-t border-slate-100 pt-4">
                                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-700">Co-makers</h4>
                                <CoMakerList members={selectedLoan.co_makers ?? selectedLoan.group_members} />
                            </section>

                            {selectedLoan.review_notes && (
                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Review Notes</p>
                                    <p className="text-sm text-slate-700 bg-slate-50 p-2.5 rounded border border-slate-100 whitespace-pre-line">{selectedLoan.review_notes}</p>
                                    {selectedLoan.reviewer && (
                                        <p className="text-xs text-slate-600 mt-1.5 text-right">— {typeof selectedLoan.reviewer === 'string' ? selectedLoan.reviewer : selectedLoan.reviewed_by?.name}</p>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                                <h4 className="font-bold text-slate-900 mb-3"><i className="fas fa-coins mr-2 text-brand-600"></i>Member financials</h4>
                                <div className="grid grid-cols-2 gap-3">
                                    {(['savings', 'share-capital'] as const).map(type => {
                                        const account = selectedLoan.borrower?.accounts?.find((item: any) => item.type === type);
                                        return <div key={type} className={`rounded-xl border p-4 ${type === 'savings' ? 'border-emerald-200 bg-emerald-50' : 'border-blue-200 bg-blue-50'}`}>
                                            <p className={`text-xs font-bold uppercase tracking-wider ${type === 'savings' ? 'text-emerald-700' : 'text-blue-700'}`}>{type === 'savings' ? 'Savings' : 'Share Capital'}</p>
                                            <p className={`mt-1 text-2xl font-extrabold ${type === 'savings' ? 'text-emerald-900' : 'text-blue-900'}`}>{peso(account?.balance ?? 0)}</p>
                                        </div>;
                                    })}
                                </div>
                                <h5 className="text-xs uppercase tracking-wider font-semibold text-slate-700 mt-5 mb-2">Employment and income</h5>
                                {selectedLoan.borrower?.employment ? (
                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                        <Summary label="Employment" value={selectedLoan.borrower.employment.type} />
                                        <Summary label="Employer" value={selectedLoan.borrower.employment.company} />
                                        <Summary label="Position" value={selectedLoan.borrower.employment.position} />
                                        <Summary label="Monthly income" value={selectedLoan.borrower.employment.monthly_income != null ? peso(selectedLoan.borrower.employment.monthly_income) : null} />
                                        <Summary label="Other income" value={selectedLoan.borrower.employment.other_income_amount != null ? `${selectedLoan.borrower.employment.other_income_source || 'Other'} · ${peso(selectedLoan.borrower.employment.other_income_amount)}` : null} />
                                    </div>
                                ) : <p className="text-sm text-slate-700">No employment or income details on file.</p>}
                            </section>
                            <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                                <h4 className="font-bold text-slate-900 mb-3"><i className="fas fa-id-card mr-2 text-brand-600"></i>Member IDs</h4>
                                {selectedLoan.borrower?.ids ? <div className="grid grid-cols-2 gap-2 text-sm">
                                    {Object.entries(selectedLoan.borrower.ids).filter(([key]) => key !== 'photos').map(([key, value]) => <Summary key={key} label={key.replace('_', ' ')} value={value as string} />)}
                                    {selectedLoan.borrower.ids.photos?.map((url: string, index: number) => <a key={url} href={url} target="_blank" rel="noreferrer" className="text-brand-700 underline">View ID image {index + 1}</a>)}
                                </div> : <p className="text-sm text-slate-700">No ID details on file.</p>}
                                <h5 className="text-xs uppercase tracking-wider font-semibold text-slate-700 mt-4 mb-2">Loan supporting documents</h5>
                                {selectedLoan.documents?.length ? selectedLoan.documents.map((document: any) => (
                                    <a key={document.id} href={document.url} target="_blank" rel="noreferrer" className="block text-sm text-brand-700 underline">{document.original_name}</a>
                                )) : <p className="text-sm text-slate-700">No loan documents uploaded.</p>}
                            </section>
                        </div>

                        <section className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
                            <h4 className="font-bold text-slate-900 mb-3"><i className="fas fa-file-invoice-dollar mr-2 text-brand-600"></i>Loans</h4>
                            {memberLoans.length ? <div className="grid gap-3 md:grid-cols-2">
                                {memberLoans.map((memberLoan: any) => {
                                    const isActive = memberLoan.review_status === 'active';
                                    return <article key={memberLoan.loan_number} className={`rounded-lg border p-4 ${isActive ? 'border-amber-200 bg-amber-50/50' : 'border-slate-200 bg-slate-50'}`}>
                                        <div className="flex items-center justify-between gap-3">
                                            <strong className="text-slate-900">{memberLoan.loan_number}</strong>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-semibold text-slate-600">{capitalize(memberLoan.type)}</span>
                                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${isActive ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'}`}>
                                                    {isActive ? 'Active' : 'Paid off'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className={`mt-3 grid gap-3 text-sm ${isActive ? 'grid-cols-2' : 'grid-cols-3'}`}>
                                            {isActive ? <>
                                                <Summary label="Principal" value={peso(memberLoan.principal)} />
                                                <Summary label="Total repayment" value={peso(memberLoan.total_repayment)} />
                                                <Summary label="Paid so far" value={peso(memberLoan.paid_amount)} />
                                                <Summary label="Remaining balance" value={peso(memberLoan.remaining_balance)} />
                                                <Summary label="Payments made" value={memberLoan.payments_done} />
                                                <Summary label="Overdue installments" value={memberLoan.overdue_count} />
                                                <Summary label="Expected end" value={memberLoan.expected_end ? fmtDate(memberLoan.expected_end) : 'Not available'} />
                                            </> : <>
                                                <Summary label="Loan amount" value={peso(memberLoan.amount)} />
                                                <Summary label="Duration" value={`${memberLoan.duration_months ?? '—'} months`} />
                                                <Summary label="Times overdue" value={memberLoan.overdue_count} />
                                            </>}
                                        </div>
                                    </article>;
                                })}
                            </div> : <p className="text-sm text-slate-700">No active or previous loans.</p>}
                        </section>

                        {selectedLoan.review_status === null && (
                            <div className="bg-brand-50 border border-brand-200 rounded-xl p-5 shadow-sm">
                                <p className="text-sm text-brand-700 mb-4 font-medium">
                                    <i className="fas fa-info-circle mr-1.5"></i>
                                    This application has not been picked up yet. Start the review to take ownership and begin the background check, or assign it to a Loan Officer above.
                                </p>
                                <div className="flex gap-3">
                                    <button onClick={backToList}
                                        className="px-5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 transition-colors shadow-sm">
                                        Back
                                    </button>
                                    {canReview && (
                                        <button onClick={startReview} disabled={reviewMutation.isPending}
                                            className="flex-1 px-5 py-2.5 bg-brand-600 text-white rounded-lg font-medium hover:bg-brand-700 transition-colors disabled:opacity-50 shadow-sm">
                                            <i className="fas fa-play-circle mr-2"></i>{reviewMutation.isPending ? 'Starting...' : 'Start Review / Process Application'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        {selectedLoan.review_status === 'under_review' && (
                            canEditCi ? (
                                <div className="space-y-4">
                                    <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-5">
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                            <div>
                                                <h4 className="font-bold text-slate-900">
                                                    <i className="fas fa-clipboard-check mr-2 text-indigo-600" aria-hidden="true"></i>
                                                    Background Check & Credit Investigation (CI) Checklist
                                                </h4>
                                                <p className="text-xs text-slate-600 mt-0.5">
                                                    Verify the applicant’s declared residence, income source, character, and obligations before marking for General Manager approval.
                                                </p>
                                            </div>
                                            {selectedLoan.interview_schedule && selectedLoan.interview_status !== 'completed' && (
                                                <button
                                                    type="button"
                                                    disabled={reviewMutation.isPending}
                                                    onClick={() => reviewMutation.mutate({ loanId: selectedLoan.id, payload: { action: 'interview_complete', notes: interviewNotes.trim() || undefined } })}
                                                    className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold hover:bg-blue-100"
                                                >
                                                    <i className="fas fa-calendar-check mr-1.5"></i>Mark Scheduled Interview Complete
                                                </button>
                                            )}
                                        </div>

                                        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                                            {checklist.map(item => (
                                                <div key={item.key} className="p-4 space-y-2.5">
                                                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                                                        <div>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="font-semibold text-sm text-slate-900">{item.label}</span>
                                                                {item.required ? (
                                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">Required</span>
                                                                ) : (
                                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">Optional</span>
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                                                        </div>
                                                        <div className="flex flex-wrap gap-1.5 shrink-0">
                                                            {(['verified', 'failed', ...(item.required ? [] : ['not_applicable']), 'pending'] as const).map(status => {
                                                                const active = item.status === status;
                                                                const styleMap: Record<string, string> = {
                                                                    verified: active ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50',
                                                                    failed: active ? 'bg-red-600 text-white border-red-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50',
                                                                    not_applicable: active ? 'bg-slate-600 text-white border-slate-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100',
                                                                    pending: active ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50',
                                                                };
                                                                const labelMap: Record<string, string> = {
                                                                    verified: 'Verified',
                                                                    failed: 'Failed',
                                                                    not_applicable: 'N/A',
                                                                    pending: 'Pending',
                                                                };
                                                                return (
                                                                    <button
                                                                        key={status}
                                                                        type="button"
                                                                        onClick={() => updateChecklistItem(item.key, { status })}
                                                                        className={`px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors ${styleMap[status]}`}
                                                                    >
                                                                        {labelMap[status]}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                    <div>
                                                        <input
                                                            type="text"
                                                            maxLength={500}
                                                            value={item.remarks}
                                                            onChange={e => updateChecklistItem(item.key, { remarks: e.target.value })}
                                                            placeholder={item.status === 'failed' ? 'Required: explain why this check failed...' : 'Field remarks (optional)...'}
                                                            className={`w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none focus:ring-2 ${item.status === 'failed' && !item.remarks.trim() ? 'border-red-400 bg-red-50 focus:ring-red-200' : 'border-slate-200 bg-slate-50 focus:ring-indigo-200'}`}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="grid gap-4 md:grid-cols-2">
                                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                                                <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={interviewConducted}
                                                        onChange={e => setInterviewConducted(e.target.checked)}
                                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                    />
                                                    Applicant Interview Conducted
                                                </label>
                                                <div>
                                                    <label className="block text-xs font-medium text-slate-700 mb-1">Interview Date & Time</label>
                                                    <input
                                                        type="datetime-local"
                                                        value={interviewDate}
                                                        onChange={e => setInterviewDate(e.target.value)}
                                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-slate-700 mb-1">Interview Notes</label>
                                                    <textarea
                                                        rows={2}
                                                        maxLength={2000}
                                                        value={interviewNotes}
                                                        onChange={e => setInterviewNotes(e.target.value)}
                                                        placeholder="Notes from applicant interview..."
                                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                                                    />
                                                </div>
                                            </div>

                                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                                                <div>
                                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1">
                                                        CI Recommendation *
                                                    </label>
                                                    <select
                                                        value={recommendation}
                                                        onChange={e => {
                                                            setRecommendation(e.target.value as any);
                                                            setServerBlockers([]);
                                                        }}
                                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                                                    >
                                                        <option value="pending">Pending Assessment</option>
                                                        <option value="recommended">Recommended</option>
                                                        <option value="recommended_with_conditions">Recommended with Conditions</option>
                                                        <option value="not_recommended">Not Recommended</option>
                                                    </select>
                                                </div>
                                                {recommendation === 'recommended_with_conditions' && (
                                                    <div>
                                                        <label className="block text-xs font-semibold text-amber-900 mb-1">
                                                            Approval Conditions * (min 10 characters)
                                                        </label>
                                                        <textarea
                                                            rows={2}
                                                            maxLength={2000}
                                                            value={conditions}
                                                            onChange={e => { setConditions(e.target.value); setServerBlockers([]); }}
                                                            placeholder="Specify conditions for General Manager review..."
                                                            className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm"
                                                        />
                                                    </div>
                                                )}
                                                <div>
                                                    <label className="block text-xs font-medium text-slate-700 mb-1">Summary / Field Findings Notes</label>
                                                    <textarea
                                                        rows={2}
                                                        maxLength={2000}
                                                        value={summaryNotes}
                                                        onChange={e => setSummaryNotes(e.target.value)}
                                                        placeholder="Overall credit investigation findings..."
                                                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Private CI Evidence Uploader */}
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <h5 className="text-sm font-bold text-slate-900">
                                                    <i className="fas fa-paperclip mr-1.5 text-indigo-600" aria-hidden="true"></i>
                                                    Private CI Evidence Photos & Documents
                                                </h5>
                                                <span className="text-xs text-slate-500">Internal officer evidence only — hidden from borrowers</span>
                                            </div>

                                            <div className="grid gap-2 sm:grid-cols-4">
                                                <select
                                                    value={docItemKey}
                                                    onChange={e => setDocItemKey(e.target.value)}
                                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                                >
                                                    <option value="">General CI Evidence</option>
                                                    {checklist.map(item => (
                                                        <option key={item.key} value={item.key}>{item.label}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="text"
                                                    maxLength={255}
                                                    value={docCaption}
                                                    onChange={e => setDocCaption(e.target.value)}
                                                    placeholder="Caption (e.g. Residence visit photo)"
                                                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                                />
                                                <input
                                                    type="file"
                                                    accept=".jpg,.jpeg,.png,.gif,.webp,.pdf"
                                                    onChange={e => setDocFile(e.target.files?.[0] ?? null)}
                                                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs file:mr-2 file:border-0 file:bg-indigo-50 file:text-indigo-700 file:px-2 file:py-0.5 file:rounded"
                                                />
                                                <button
                                                    type="button"
                                                    disabled={!docFile || uploadCiDocMutation.isPending}
                                                    onClick={() => docFile && uploadCiDocMutation.mutate({ loanId: selectedLoan.id, file: docFile, itemKey: docItemKey, caption: docCaption })}
                                                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                                >
                                                    {uploadCiDocMutation.isPending ? 'Uploading...' : 'Upload CI File'}
                                                </button>
                                            </div>

                                            {selectedLoan.background_check?.documents?.length > 0 && (
                                                <div className="space-y-1.5 pt-2">
                                                    {selectedLoan.background_check.documents.map((doc: any) => (
                                                        <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                                                            <div className="min-w-0 flex-1">
                                                                <span className="font-semibold text-slate-800">{doc.original_name}</span>
                                                                {doc.checklist_item_key && <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700">{doc.checklist_item_key.replace(/_/g, ' ')}</span>}
                                                                {doc.caption && <span className="ml-2 text-slate-600">· {doc.caption}</span>}
                                                            </div>
                                                            <div className="flex items-center gap-3 font-semibold">
                                                                <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">View</a>
                                                                <a href={`${doc.url}?disposition=attachment`} className="text-indigo-700 hover:underline">Download</a>
                                                                <button
                                                                    type="button"
                                                                    disabled={deleteCiDocMutation.isPending}
                                                                    onClick={() => deleteCiDocMutation.mutate({ loanId: selectedLoan.id, docId: doc.id })}
                                                                    className="text-red-600 hover:underline"
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {displayedBlockers.length > 0 && (
                                            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                                                <p className="font-semibold mb-1">Before marking For Approval:</p>
                                                <ul className="list-disc pl-5 space-y-0.5">
                                                    {displayedBlockers.map((blocker, idx) => (
                                                        <li key={idx}>{blocker}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                                            <button
                                                type="button"
                                                onClick={backToList}
                                                className="px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm font-medium hover:bg-slate-50"
                                            >
                                                Back to List
                                            </button>
                                            <button
                                                type="button"
                                                disabled={saveCiMutation.isPending}
                                                onClick={() => saveCiMutation.mutate(selectedLoan.id)}
                                                className="px-4 py-2.5 bg-slate-700 text-white rounded-lg text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                                            >
                                                <i className="fas fa-save mr-1.5"></i>{saveCiMutation.isPending ? 'Saving...' : 'Save CI Draft'}
                                            </button>
                                            {canReject && (
                                                <button
                                                    type="button"
                                                    onClick={() => { setShowRejectBox(v => !v); setNotesError(''); }}
                                                    className={`px-4 py-2.5 rounded-lg text-sm font-semibold border ${showRejectBox ? 'bg-red-600 text-white border-red-600' : 'bg-white border-red-300 text-red-700 hover:bg-red-50'}`}
                                                >
                                                    <i className="fas fa-times-circle mr-1.5"></i>Reject Application
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                disabled={reviewMutation.isPending || clientBlockers.length > 0}
                                                onClick={handleEndorse}
                                                className="flex-1 px-5 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-semibold hover:bg-brand-700 disabled:opacity-50"
                                            >
                                                <i className="fas fa-thumbs-up mr-1.5"></i>{reviewMutation.isPending ? 'Submitting...' : 'Mark for Approval'}
                                            </button>
                                        </div>

                                        {showRejectBox && (
                                            <div className="rounded-xl border-2 border-red-200 bg-red-50/40 p-4 space-y-4">
                                                <ReasonSelector
                                                    label="Rejection Reason"
                                                    required
                                                    options={LOAN_REJECTION_REASONS}
                                                    value={loanReviewNotes}
                                                    onChange={val => { setLoanReviewNotes(val); if (notesError) setNotesError(''); }}
                                                    onOtherIncompleteChange={setRejectOtherIncomplete}
                                                    error={notesError}
                                                    otherPlaceholder="Explain why this application is being rejected (minimum 10 characters)..."
                                                    maxLength={1000}
                                                    minLength={10}
                                                    rows={3}
                                                    accent="red"
                                                />
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => { setShowRejectBox(false); setNotesError(''); }}
                                                        className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={reviewMutation.isPending}
                                                        onClick={handleRejectConfirm}
                                                        className="px-5 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                                                    >
                                                        {reviewMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                        <i className="fas fa-user-lock mr-2" aria-hidden="true"></i>
                                        This application is currently assigned to <strong>{selectedLoan.assigned_loan_officer?.name || 'another loan officer'}</strong> for credit investigation. Read-only progress is shown below.
                                    </div>
                                    <BackgroundCheckReport backgroundCheck={selectedLoan.background_check} />
                                    <button onClick={backToList} className="w-full py-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 font-medium hover:bg-slate-50 text-sm shadow-sm">
                                        Back to List
                                    </button>
                                </div>
                            )
                        )}

                        {selectedLoan.review_status === 'endorsed_for_approval' && (
                            <div className="space-y-4">
                                <BackgroundCheckReport backgroundCheck={selectedLoan.background_check} />

                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 shadow-sm">
                                    {canFinalApprove && !isCurrentReviewer ? (
                                        <>
                                            <p className="text-sm text-blue-900 mb-4 font-medium">
                                                <i className="fas fa-star mr-1.5"></i>
                                                Marked for approval by {selectedLoan.reviewed_by?.name || selectedLoan.reviewer || 'the assigned Loan Officer'}. Review the background check report above and confirm final approval.
                                            </p>
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Notes (optional for Approve / Return)</label>
                                                    <textarea
                                                        rows={2}
                                                        value={showRejectBox ? '' : loanReviewNotes}
                                                        onChange={e => setLoanReviewNotes(e.target.value)}
                                                        disabled={showRejectBox}
                                                        placeholder="Any final notes or instructions if returning..."
                                                        className="w-full px-3 py-2 border border-slate-300 bg-white rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-slate-100"
                                                    />
                                                </div>
                                                <div className="flex flex-wrap gap-3">
                                                    <button onClick={backToList}
                                                        className="px-5 py-2.5 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm">
                                                        Back
                                                    </button>
                                                    <button onClick={() => reviewMutation.mutate({ loanId: selectedLoan.id, payload: { action: 'return_for_review', notes: loanReviewNotes.trim() || undefined } })}
                                                        disabled={reviewMutation.isPending}
                                                        className="px-5 py-2.5 bg-slate-600 text-white rounded-lg text-sm font-medium hover:bg-slate-700 transition-colors disabled:opacity-50 shadow-sm">
                                                        <i className="fas fa-undo mr-1.5"></i>Return to Loan Officer
                                                    </button>
                                                    {canReject && (
                                                        <button
                                                            type="button"
                                                            onClick={() => { setShowRejectBox(v => !v); setLoanReviewNotes(''); setNotesError(''); }}
                                                            className="px-5 py-2.5 bg-white border border-red-300 text-red-700 rounded-lg text-sm font-medium hover:bg-red-50 shadow-sm"
                                                        >
                                                            <i className="fas fa-times-circle mr-1.5"></i>Reject
                                                        </button>
                                                    )}
                                                    <button onClick={() => reviewMutation.mutate({ loanId: selectedLoan.id, payload: { action: 'approve', notes: loanReviewNotes.trim() || undefined } })}
                                                        disabled={reviewMutation.isPending}
                                                        className="flex-1 px-5 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-semibold hover:bg-brand-700 transition-colors disabled:opacity-50 shadow-sm">
                                                        <i className="fas fa-check-circle mr-1.5"></i>{reviewMutation.isPending ? 'Processing...' : 'Confirm & Final Approve'}
                                                    </button>
                                                </div>

                                                {showRejectBox && (
                                                    <div className="rounded-xl border-2 border-red-200 bg-white p-4 space-y-4">
                                                        <ReasonSelector
                                                            label="Rejection Reason"
                                                            required
                                                            options={LOAN_REJECTION_REASONS}
                                                            value={loanReviewNotes}
                                                            onChange={val => { setLoanReviewNotes(val); if (notesError) setNotesError(''); }}
                                                            onOtherIncompleteChange={setRejectOtherIncomplete}
                                                            error={notesError}
                                                            otherPlaceholder="Explain why this application is being rejected (minimum 10 characters)..."
                                                            maxLength={1000}
                                                            minLength={10}
                                                            rows={3}
                                                            accent="red"
                                                        />
                                                        <div className="flex justify-end gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => { setShowRejectBox(false); setNotesError(''); }}
                                                                className="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={reviewMutation.isPending}
                                                                onClick={handleRejectConfirm}
                                                                className="px-5 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                                                            >
                                                                {reviewMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </>
                                    ) : isCurrentReviewer ? (
                                        <>
                                            <p className="text-sm text-blue-800 font-medium">
                                                <i className="fas fa-user-shield mr-1.5"></i>
                                                This application has been marked for approval. Separation of duties requires another authorized approver (General Manager) to issue final approval.
                                            </p>
                                            <button onClick={backToList}
                                                className="mt-5 w-full py-2.5 bg-white border border-blue-300 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors shadow-sm">
                                                Back to List
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <p className="text-sm text-blue-800 font-medium">
                                                <i className="fas fa-clock mr-1.5"></i>
                                                Marked for approval — awaiting final approval from the General Manager.
                                            </p>
                                            <button onClick={backToList}
                                                className="mt-5 w-full py-2.5 bg-white border border-blue-300 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors shadow-sm">
                                                Back to List
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
}

function Summary({ label, value }: { label: string; value?: string | number | null }) {
    return <div>
        <p className="text-xs text-slate-700 capitalize">{label.replace(/_/g, ' ')}</p>
        <p className="font-medium text-slate-800">{value === null || value === undefined || value === '' ? 'Not on file' : value}</p>
    </div>;
}
