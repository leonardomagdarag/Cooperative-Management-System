import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { useToast } from '../../contexts/ToastContext';
import LoadingIndicator from '../ui/LoadingIndicator';

export interface LoanAgreementPayload {
    id: number;
    agreement_number: string;
    loan_id: number;
    loan_number: string;
    loan_type: string;
    loan_status: string;
    generated_at: string | null;
    logo_url: string;
    template: {
        header_cooperative: string;
        header_address: string;
        title: string;
        promise_clause: string;
        show_insurance_column: boolean;
        show_share_capital_column: boolean;
        show_savings_column: boolean;
        insurance_mode?: 'fixed' | 'percent';
        insurance_value?: number;
        share_capital_mode?: 'fixed' | 'percent';
        share_capital_value?: number;
        savings_mode?: 'fixed' | 'percent';
        savings_value?: number;
        total_column_label: string;
        penalty_clause: string;
        signing_clause: string;
        borrower_signature_label: string;
        witness_signature_label: string;
        include_co_borrower: boolean;
        co_borrower_heading: string;
        co_borrower_clause: string;
        co_borrower_signature_label: string;
        approval_heading: string;
        approval_clause: string;
        general_manager_name: string;
        general_manager_title: string;
    };
    borrower: {
        name: string;
        age: string | null;
        address: string | null;
        contact_no: string | null;
        spouse_name: string | null;
    };
    loan_details: {
        loan_amount: number;
        loan_amount_formatted: string;
        term_months: number;
        payment_frequency: string;
        frequency_phrase: string;
        frequency_label: string;
        principal_installment: number;
        principal_installment_formatted: string;
        interest_installment: number;
        interest_installment_formatted: string;
        insurance_installment: number;
        insurance_installment_formatted: string;
        share_capital_installment: number;
        share_capital_installment_formatted: string;
        savings_installment: number;
        savings_installment_formatted: string;
        total_payment: number;
        total_payment_formatted: string;
    };
    approval: {
        approved_at: string | null;
        approval_day: string;
        approval_month: string;
        approval_year: string;
        approver_name: string;
        reviewer_name: string | null;
    };
    rendered: {
        header_cooperative: string;
        header_address: string;
        title: string;
        promise_clause: string;
        total_column_label: string;
        penalty_clause: string;
        signing_clause: string;
        borrower_signature_label: string;
        witness_signature_label: string;
        co_borrower_heading: string;
        co_borrower_clause: string;
        co_borrower_signature_label: string;
        approval_heading: string;
        approval_clause: string;
        general_manager_name: string;
        general_manager_title: string;
    };
}

interface LoanAgreementSheetProps {
    loanId: number;
    compact?: boolean;
    showActions?: boolean;
}

export default function LoanAgreementSheet({ loanId, compact = false, showActions = true }: LoanAgreementSheetProps) {
    const { addToast } = useToast();
    const [downloading, setDownloading] = useState(false);

    const { data, isLoading, isError, error } = useQuery({
        queryKey: ['loan-agreement', loanId],
        queryFn: () => api.get(`/api/loans/${loanId}/agreement`),
        enabled: !!loanId,
    });

    const agreement: LoanAgreementPayload | undefined = data?.data?.data;

    const handleDownloadPdf = async () => {
        if (!agreement || downloading) return;
        setDownloading(true);
        try {
            const response = await api.get(`/api/loans/${loanId}/agreement/pdf`, {
                responseType: 'blob',
            });
            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `Loan-Agreement-${agreement.loan_number || loanId}.pdf`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.URL.revokeObjectURL(url);
        } catch (err: any) {
            addToast(err?.response?.data?.message || 'Failed to download PDF agreement.', 'error');
        } finally {
            setDownloading(false);
        }
    };

    if (isLoading) {
        return <LoadingIndicator message="Loading loan agreement..." />;
    }

    if (isError || !agreement) {
        const message = (error as any)?.response?.data?.message || 'Loan agreement is not available for this loan.';
        return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-800">
                <i className="fas fa-file-circle-exclamation mr-2" aria-hidden="true"></i>
                {message}
            </div>
        );
    }

    const { template, borrower, loan_details: loanDetails, rendered } = agreement;

    return (
        <div className="space-y-4">
            {showActions && (
                <div data-tour="la-actions" className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">{agreement.agreement_number}</span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span>Ready for signature &amp; printing</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={handleDownloadPdf}
                            disabled={downloading}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            <i className={`fas ${downloading ? 'fa-spinner fa-spin' : 'fa-file-pdf text-red-600'}`} aria-hidden="true"></i>
                            {downloading ? 'Preparing PDF...' : 'Download PDF'}
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
                        >
                            <i className="fas fa-print" aria-hidden="true"></i>
                            Print Agreement
                        </button>
                    </div>
                </div>
            )}

            <div data-tour="la-document" className={`agreement-print-area mx-auto rounded-lg border border-slate-300 bg-white text-gray-900 shadow-xs ${compact ? 'p-6 sm:p-8' : 'p-6 sm:p-10'}`}>
                {/* Cooperative Header */}
                <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
                    <img
                        src={agreement.logo_url || '/images/Logo.png'}
                        alt="Settlers Credit Cooperative"
                        className="h-16 w-16 shrink-0 object-contain"
                    />
                    <div className="flex-1 text-center pr-8">
                        <h3 className="text-base font-bold uppercase tracking-wide text-gray-900">
                            {rendered.header_cooperative}
                        </h3>
                        <p className="mt-0.5 text-[11px] leading-snug text-gray-600">
                            {rendered.header_address}
                        </p>
                    </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500">
                    <span>Agreement No: <strong className="text-gray-700">{agreement.agreement_number}</strong></span>
                    <span>Loan Ref: <strong className="text-gray-700">{agreement.loan_number}</strong></span>
                </div>

                <h4 className="mt-3 mb-5 text-center text-lg font-bold text-gray-900">
                    {rendered.title}
                </h4>

                {/* Section 1: Member Information */}
                <div className="mb-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-900">
                        1. IMPORMASYON NG MIYEMBRO
                    </p>
                    <table className="w-full border-collapse text-xs">
                        <tbody>
                            <tr>
                                <td className="w-1/3 border border-gray-700 bg-gray-50 px-3 py-1.5 font-bold">PANGALAN</td>
                                <td className="border border-gray-700 px-3 py-1.5">{borrower.name || '\u00A0'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-700 bg-gray-50 px-3 py-1.5 font-bold">EDAD</td>
                                <td className="border border-gray-700 px-3 py-1.5">{borrower.age || '\u00A0'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-700 bg-gray-50 px-3 py-1.5 font-bold">ADDRESS</td>
                                <td className="border border-gray-700 px-3 py-1.5">{borrower.address || '\u00A0'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-700 bg-gray-50 px-3 py-1.5 font-bold">CONTACT NO.</td>
                                <td className="border border-gray-700 px-3 py-1.5">{borrower.contact_no || '\u00A0'}</td>
                            </tr>
                            <tr>
                                <td className="border border-gray-700 bg-gray-50 px-3 py-1.5 font-bold">PANGALAN NG ASAWA</td>
                                <td className="border border-gray-700 px-3 py-1.5">{borrower.spouse_name || '\u00A0'}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* Section 2: Loan Amount */}
                <div className="my-4 text-xs font-bold text-gray-900">
                    2. HALAGA NG INUUTANG:&nbsp;&nbsp;&nbsp;₱{' '}
                    <span className="inline-block min-w-44 border-b border-gray-900 px-3 pb-0.5 text-sm font-bold">
                        {loanDetails.loan_amount_formatted}
                    </span>
                </div>

                {/* Section 3: Repayment Term & Installment Breakdown */}
                <div className="mt-4">
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-gray-900">
                        3. KASUNDUAN SA TERMINO AT HALAGA NG PAGBABAYAD:
                    </p>
                    <p className="mb-3 text-justify text-xs leading-relaxed text-gray-800">
                        {rendered.promise_clause}
                    </p>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-center text-[11px]">
                            <thead>
                                <tr className="bg-gray-100 font-bold text-gray-900">
                                    <th className="border border-gray-800 px-2 py-2 leading-tight">
                                        LOAN INSTALLMENT<br />(Principal)
                                    </th>
                                    <th className="border border-gray-800 px-2 py-2 leading-tight">
                                        LOAN INSTALLMENT<br />(Interest)
                                    </th>
                                    {template.show_insurance_column && (
                                        <th className="border border-gray-800 px-2 py-2 leading-tight">INSURANCE</th>
                                    )}
                                    {template.show_share_capital_column && (
                                        <th className="border border-gray-800 px-2 py-2 leading-tight">SHARE CAPITAL</th>
                                    )}
                                    {template.show_savings_column && (
                                        <th className="border border-gray-800 px-2 py-2 leading-tight">SAVINGS</th>
                                    )}
                                    <th className="border border-gray-800 px-2 py-2 leading-tight">
                                        {rendered.total_column_label}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="h-9 text-xs font-semibold text-gray-900">
                                    <td className="border border-gray-800 px-2 py-2">
                                        ₱ {loanDetails.principal_installment_formatted}
                                    </td>
                                    <td className="border border-gray-800 px-2 py-2">
                                        ₱ {loanDetails.interest_installment_formatted}
                                    </td>
                                    {template.show_insurance_column && (
                                        <td className="border border-gray-800 px-2 py-2">
                                            ₱ {loanDetails.insurance_installment_formatted}
                                        </td>
                                    )}
                                    {template.show_share_capital_column && (
                                        <td className="border border-gray-800 px-2 py-2">
                                            ₱ {loanDetails.share_capital_installment_formatted}
                                        </td>
                                    )}
                                    {template.show_savings_column && (
                                        <td className="border border-gray-800 px-2 py-2">
                                            ₱ {loanDetails.savings_installment_formatted}
                                        </td>
                                    )}
                                    <td className="border border-gray-800 px-2 py-2">
                                        ₱ {loanDetails.total_payment_formatted}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Section 4: Penalty / Guarantee & Borrower Signature */}
                <div className="mt-4 space-y-2.5 text-justify text-xs leading-relaxed text-gray-800">
                    <p>4. {rendered.penalty_clause}</p>
                    {rendered.signing_clause && <p>{rendered.signing_clause}</p>}
                </div>

                <div className="mt-9 grid grid-cols-2 gap-10 text-center text-[11px] font-bold text-gray-900">
                    <div>
                        <div className="border-t border-gray-900 pt-1.5">
                            {rendered.borrower_signature_label}
                        </div>
                    </div>
                    <div>
                        <div className="border-t border-gray-900 pt-1.5">
                            {rendered.witness_signature_label}
                        </div>
                    </div>
                </div>

                {/* Co-Borrower Section (when enabled on template) */}
                {template.include_co_borrower && rendered.co_borrower_clause && (
                    <div className="mt-7 pt-2">
                        {rendered.co_borrower_heading && (
                            <p className="mb-2 text-center text-xs font-bold uppercase tracking-wide text-gray-900">
                                {rendered.co_borrower_heading}
                            </p>
                        )}
                        <p className="text-justify text-xs leading-relaxed text-gray-800">
                            {rendered.co_borrower_clause}
                        </p>
                        <div className="mt-9 grid grid-cols-2 gap-10 text-center text-[11px] font-bold text-gray-900">
                            <div>
                                <div className="border-t border-gray-900 pt-1.5">
                                    {rendered.co_borrower_signature_label}
                                </div>
                            </div>
                            <div>
                                <div className="border-t border-gray-900 pt-1.5">
                                    {rendered.witness_signature_label}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* General Manager Approval Block */}
                <div className="mt-7 pt-2 text-xs text-gray-900">
                    {rendered.approval_heading && (
                        <p className="mb-5 text-[11px] font-bold uppercase tracking-wide">
                            {rendered.approval_heading}
                        </p>
                    )}
                    {rendered.approval_clause && (
                        <p className="mb-7 text-justify leading-relaxed text-gray-800">
                            {rendered.approval_clause}
                        </p>
                    )}
                    <div className="mt-6 w-64">
                        <div className="border-t border-gray-900 pt-1.5 text-xs">
                            <span className="font-bold">{rendered.general_manager_name}</span>
                            {rendered.general_manager_title ? `, ${rendered.general_manager_title}` : ''}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
