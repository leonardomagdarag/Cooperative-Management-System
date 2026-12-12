import { useState } from 'react';
import ReasonSelector from '../../components/ui/ReasonSelector';
import { DECLINE_APPLICATION_REASONS } from '../../lib/reasonOptions';
import { useOptionalTutorial } from '../../contexts/TutorialContext';

interface DeclineApplicationModalProps {
    member: any;
    onConfirm: (reason: string) => void;
    onClose: () => void;
    submitting?: boolean;
}

export default function DeclineApplicationModal({ member, onConfirm, onClose, submitting }: DeclineApplicationModalProps) {
    const tutorial = useOptionalTutorial();
    const [reason, setReason] = useState('');
    const [otherIncomplete, setOtherIncomplete] = useState(false);
    const [error, setError] = useState('');

    const submit = () => {
        if (!reason.trim()) {
            setError('Please select or provide a reason for declining the application');
            return;
        }
        if (otherIncomplete) {
            setError('Please specify the other reason');
            return;
        }
        onConfirm(reason.trim());
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
            <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                <div className="shrink-0 bg-gradient-to-r from-red-600 to-rose-600 px-6 py-5 text-white">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Decline Membership Application</h2>
                        <div className="flex items-center gap-1">
                            {tutorial && (
                                <button
                                    type="button"
                                    onClick={e => {
                                        e.stopPropagation();
                                        tutorial.openDrawer('current', 'modal-decline-application');
                                    }}
                                    aria-label="Quick Guide & Tutorials"
                                    title="Quick Guide & Tutorials"
                                    className="rounded-full p-1 text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                                >
                                    <i className="fas fa-question-circle" aria-hidden="true" />
                                </button>
                            )}
                            <button type="button" onClick={onClose} className="text-white/70 hover:text-white cursor-pointer"><i className="fas fa-times"></i></button>
                        </div>
                    </div>
                    <p className="mt-1 text-sm text-white/80">This will notify <strong>{member.name || member.email}</strong> that their application is declined.</p>
                </div>
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    <div data-tour="da-reason">
                        <ReasonSelector
                            label="Reason"
                            required
                            options={DECLINE_APPLICATION_REASONS}
                            value={reason}
                            onChange={val => { setReason(val); setError(''); }}
                            onOtherIncompleteChange={setOtherIncomplete}
                            error={error}
                            otherPlaceholder="Explain why the application is declined..."
                            maxLength={500}
                            rows={3}
                            accent="red"
                            showCharCount
                        />
                    </div>
                    <div className="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
                        <i className="fas fa-info-circle mt-0.5"></i>
                        <span>The applicant's membership record will be archived. An officer can create a new record with the same email after a future office application.</span>
                    </div>
                </div>
                <div className="shrink-0 flex items-center justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
                    <button onClick={onClose} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                    <button
                        onClick={submit}
                        disabled={submitting || !reason.trim() || otherIncomplete}
                        className="inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        {submitting ? <><i className="fas fa-spinner fa-spin mr-2"></i>Declining...</> : <><i className="fas fa-times mr-2"></i>Decline Application</>}
                    </button>
                </div>
            </div>
        </div>
    );
}
