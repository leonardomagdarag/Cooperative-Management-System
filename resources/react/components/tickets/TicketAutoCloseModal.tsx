import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Modal from '../ui/Modal';
import ModalHeader from '../ui/ModalHeader';
import Button from '../ui/Button';
import { updateTicketAutoCloseSettings, type TicketAutoCloseSettings } from '../../api/tickets';
import { useToast } from '../../contexts/ToastContext';

interface TicketAutoCloseModalProps {
    open: boolean;
    onClose: () => void;
    currentSettings?: TicketAutoCloseSettings;
}

const PRESETS = [
    { label: '12 hours', hours: 12 },
    { label: '1 day (24h)', hours: 24 },
    { label: '2 days (48h)', hours: 48 },
    { label: '3 days (72h)', hours: 72 },
    { label: '7 days (168h)', hours: 168 },
];

export default function TicketAutoCloseModal({ open, onClose, currentSettings }: TicketAutoCloseModalProps) {
    const { addToast } = useToast();
    const queryClient = useQueryClient();

    const [enabled, setEnabled] = useState(currentSettings?.enabled ?? true);
    const [hours, setHours] = useState(String(currentSettings?.hours ?? 24));
    const [error, setError] = useState('');

    useEffect(() => {
        if (open && currentSettings) {
            setEnabled(currentSettings.enabled);
            setHours(String(currentSettings.hours));
            setError('');
        }
    }, [open, currentSettings]);

    const saveMutation = useMutation({
        mutationFn: (payload: TicketAutoCloseSettings) => updateTicketAutoCloseSettings(payload),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['ticket-auto-close-settings'] });
            addToast(res.message || 'Auto-close settings saved.', 'success');
            onClose();
        },
        onError: (err: any) => {
            addToast(err.response?.data?.message || 'Failed to update auto-close settings.', 'error');
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const parsed = parseInt(hours, 10);
        if (Number.isNaN(parsed) || parsed < 1 || parsed > 720) {
            setError('Enter a whole number of hours between 1 and 720 (30 days).');
            return;
        }
        setError('');
        saveMutation.mutate({ enabled, hours: parsed });
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Automated Ticket Closing"
            size="md"
            header={
                <ModalHeader
                    title="Automated Ticket Closing"
                    subtitle="Configure when inactive tickets waiting on requester replies are closed automatically."
                    tutorialId="modal-ticket-auto-close"
                    onClose={onClose}
                />
            }
        >
            <form onSubmit={handleSubmit} className="space-y-5">
                <label data-tour="tac-toggle" className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4 cursor-pointer">
                    <div>
                        <span className="block text-sm font-semibold text-gray-900">Enable Automated Closing</span>
                        <span className="mt-0.5 block text-xs text-gray-500">
                            Automatically closes tickets when the requester has not responded within the inactivity window.
                        </span>
                    </div>
                    <input
                        type="checkbox"
                        checked={enabled}
                        onChange={e => setEnabled(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                </label>

                <div data-tour="tac-hours">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                        Close after inactivity (hours)
                    </label>
                    <input
                        type="number"
                        min={1}
                        max={720}
                        step={1}
                        value={hours}
                        onChange={e => { setHours(e.target.value); if (error) setError(''); }}
                        disabled={!enabled || saveMutation.isPending}
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:bg-gray-100 disabled:text-gray-500"
                    />
                    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {PRESETS.map(preset => (
                            <button
                                key={preset.hours}
                                type="button"
                                disabled={!enabled || saveMutation.isPending}
                                onClick={() => { setHours(String(preset.hours)); if (error) setError(''); }}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                                    Number(hours) === preset.hours
                                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900 space-y-1">
                    <p className="font-semibold flex items-center gap-1.5">
                        <i className="fas fa-shield-alt text-blue-600" />
                        Built-in Auto-Close Safeguards
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-blue-800">
                        <li>Unassigned tickets are never auto-closed.</li>
                        <li>Tickets without at least one public officer reply (internal notes excluded) are never auto-closed.</li>
                        <li>Tickets waiting on an officer reply (where the requester sent the latest message) are never auto-closed.</li>
                    </ul>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-gray-200 pt-4">
                    <Button type="button" variant="secondary" onClick={onClose} disabled={saveMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" isLoading={saveMutation.isPending}>
                        Save Settings
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
