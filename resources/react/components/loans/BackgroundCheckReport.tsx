export interface BackgroundCheckItem {
    key: string;
    label: string;
    category: string;
    required: boolean;
    description: string;
    status: 'pending' | 'verified' | 'failed' | 'not_applicable';
    remarks: string;
}

export interface BackgroundCheckDocument {
    id: number;
    loan_background_check_id?: number;
    checklist_item_key?: string | null;
    caption?: string | null;
    original_name: string;
    mime_type?: string | null;
    file_size?: number | null;
    uploaded_by?: string | null;
    uploaded_at?: string | null;
    url: string;
}

export interface BackgroundCheckSummary {
    total: number;
    total_required: number;
    verified_count: number;
    failed_count: number;
    pending_count: number;
    na_count: number;
    recommendation: 'pending' | 'recommended' | 'recommended_with_conditions' | 'not_recommended';
    is_complete: boolean;
    blockers: string[];
    is_locked: boolean;
}

export interface LoanBackgroundCheckData {
    id?: number | null;
    loan_id: number;
    exists: boolean;
    conducted_by?: { id: number; name: string; user_number?: string | null } | null;
    checklist: BackgroundCheckItem[];
    summary: BackgroundCheckSummary;
    interview_conducted: boolean;
    interview_date?: string | null;
    interview_notes?: string | null;
    residence_verified_at?: string | null;
    recommendation: 'pending' | 'recommended' | 'recommended_with_conditions' | 'not_recommended';
    conditions?: string | null;
    summary_notes?: string | null;
    completed_at?: string | null;
    locked_at?: string | null;
    is_locked: boolean;
    documents: BackgroundCheckDocument[];
}

const itemStatusMeta = (status: string): { label: string; badgeClass: string; icon: string } => {
    switch (status) {
        case 'verified':
            return { label: 'Verified', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: 'fas fa-check-circle' };
        case 'failed':
            return { label: 'Failed', badgeClass: 'bg-red-100 text-red-800 border-red-200', icon: 'fas fa-times-circle' };
        case 'not_applicable':
            return { label: 'N/A', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'fas fa-minus-circle' };
        default:
            return { label: 'Pending', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200', icon: 'fas fa-clock' };
    }
};

export const recommendationMeta = (rec?: string | null): { label: string; badgeClass: string } => {
    switch (rec) {
        case 'recommended':
            return { label: 'Recommended', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
        case 'recommended_with_conditions':
            return { label: 'Recommended with Conditions', badgeClass: 'bg-amber-100 text-amber-900 border-amber-300' };
        case 'not_recommended':
            return { label: 'Not Recommended', badgeClass: 'bg-red-100 text-red-800 border-red-200' };
        default:
            return { label: 'Pending Assessment', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
};

const fmtDateTime = (iso?: string | null) => {
    if (!iso) return '—';
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime())
        ? iso
        : parsed.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export default function BackgroundCheckReport({ backgroundCheck }: { backgroundCheck?: LoanBackgroundCheckData | null }) {
    if (!backgroundCheck) {
        return (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                No credit investigation (background check) record has been started for this loan yet.
            </div>
        );
    }

    const summary = backgroundCheck.summary;
    const rec = recommendationMeta(backgroundCheck.recommendation);
    const showWarning = summary.failed_count > 0 || backgroundCheck.recommendation === 'recommended_with_conditions';

    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-slate-900">
                                <i className="fas fa-clipboard-check mr-2 text-indigo-600" aria-hidden="true"></i>
                                Credit Investigation & Background Check
                            </h4>
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                <i className="fas fa-eye-slash text-[10px]" aria-hidden="true"></i>
                                Officer-only report
                            </span>
                            {backgroundCheck.is_locked && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                    <i className="fas fa-lock text-[10px]" aria-hidden="true"></i>
                                    Locked
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                            Conducted by: <strong className="text-slate-800">{backgroundCheck.conducted_by?.name || 'Not assigned'}</strong>
                            {backgroundCheck.completed_at && <> · Completed {fmtDateTime(backgroundCheck.completed_at)}</>}
                        </p>
                    </div>
                    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${rec.badgeClass}`}>
                        {rec.label}
                    </span>
                </div>

                {showWarning && (
                    <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950" role="status">
                        <div className="font-semibold flex items-center gap-2">
                            <i className="fas fa-exclamation-triangle text-amber-700" aria-hidden="true"></i>
                            {summary.failed_count > 0
                                ? `${summary.failed_count} checklist item(s) marked failed — review remarks carefully before deciding.`
                                : 'Recommended with Conditions'}
                        </div>
                        {backgroundCheck.conditions && (
                            <p className="mt-1.5 text-xs whitespace-pre-line text-amber-900">
                                <strong>Conditions:</strong> {backgroundCheck.conditions}
                            </p>
                        )}
                    </div>
                )}

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
                        <div className="text-lg font-bold text-emerald-800">{summary.verified_count}</div>
                        <div className="text-[11px] font-semibold uppercase text-emerald-700">Verified</div>
                    </div>
                    <div className="rounded-lg border border-red-200 bg-red-50 p-2.5">
                        <div className="text-lg font-bold text-red-800">{summary.failed_count}</div>
                        <div className="text-[11px] font-semibold uppercase text-red-700">Failed</div>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                        <div className="text-lg font-bold text-amber-800">{summary.pending_count}</div>
                        <div className="text-[11px] font-semibold uppercase text-amber-700">Pending</div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <div className="text-lg font-bold text-slate-700">{summary.na_count}</div>
                        <div className="text-[11px] font-semibold uppercase text-slate-600">N/A</div>
                    </div>
                </div>

                <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {backgroundCheck.checklist.map(item => {
                        const meta = itemStatusMeta(item.status);
                        return (
                            <div key={item.key} className="p-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold text-sm text-slate-900">{item.label}</span>
                                        {item.required && (
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                                Required
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                                    {item.remarks && (
                                        <p className={`mt-1.5 rounded border px-2.5 py-1.5 text-xs whitespace-pre-line ${item.status === 'failed' ? 'border-red-200 bg-red-50 text-red-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                                            <strong>Remarks:</strong> {item.remarks}
                                        </p>
                                    )}
                                </div>
                                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}>
                                    <i className={meta.icon} aria-hidden="true"></i>
                                    {meta.label}
                                </span>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">Interview Verification</p>
                        <p className="mt-1 font-medium text-slate-900">
                            {backgroundCheck.interview_conducted ? 'Completed' : 'Not yet recorded'}
                            {backgroundCheck.interview_date ? ` · ${fmtDateTime(backgroundCheck.interview_date)}` : ''}
                        </p>
                        {backgroundCheck.interview_notes && (
                            <p className="mt-1.5 text-xs text-slate-700 whitespace-pre-line">{backgroundCheck.interview_notes}</p>
                        )}
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">CI Summary / Field Findings</p>
                        <p className="mt-1 text-xs text-slate-700 whitespace-pre-line">
                            {backgroundCheck.summary_notes || 'No overall summary notes recorded.'}
                        </p>
                    </div>
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h5 className="font-bold text-sm text-slate-900">
                        <i className="fas fa-folder-open mr-2 text-indigo-600" aria-hidden="true"></i>
                        Private CI Evidence Documents ({backgroundCheck.documents?.length ?? 0})
                    </h5>
                    <span className="text-xs text-slate-500">Internal officer evidence — hidden from borrowers</span>
                </div>

                {backgroundCheck.documents?.length ? (
                    <div className="space-y-2">
                        {backgroundCheck.documents.map(doc => (
                            <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                                <div className="min-w-0 flex-1">
                                    <p className="font-medium text-slate-900 truncate">{doc.original_name}</p>
                                    <p className="text-xs text-slate-500">
                                        {doc.checklist_item_key && <span className="mr-2 rounded bg-indigo-50 px-1.5 py-0.5 text-indigo-700 font-medium">{doc.checklist_item_key.replace(/_/g, ' ')}</span>}
                                        {doc.caption && <span className="mr-2">{doc.caption} ·</span>}
                                        {doc.uploaded_by && <span>Uploaded by {doc.uploaded_by}</span>}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 text-xs font-semibold">
                                    <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">
                                        View
                                    </a>
                                    <a href={`${doc.url}?disposition=attachment`} className="text-indigo-700 hover:underline">
                                        Download
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-500">No private CI evidence documents uploaded.</p>
                )}
            </div>
        </div>
    );
}
