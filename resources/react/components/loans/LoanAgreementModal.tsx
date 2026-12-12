import Modal from '../ui/Modal';
import LoanAgreementSheet from './LoanAgreementSheet';

interface LoanAgreementModalProps {
    loanId: number | null;
    loanNumber?: string;
    onClose: () => void;
}

export default function LoanAgreementModal({ loanId, loanNumber, onClose }: LoanAgreementModalProps) {
    return (
        <Modal
            open={loanId !== null}
            onClose={onClose}
            title={`Loan Agreement${loanNumber ? ` — ${loanNumber}` : ''}`}
            tutorialId="modal-loan-agreement"
            size="2xl"
        >
            {loanId !== null && (
                <div className="space-y-4">
                    <LoanAgreementSheet loanId={loanId} />
                    <div className="no-print flex justify-end border-t border-slate-200 pt-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </Modal>
    );
}
