import { useMemo, useState } from 'react';
import { type OfficerTicketPerformance, type TicketAnalyticsSummary, type TicketPriorityBreakdown } from '../../api/tickets';

interface TicketAnalyticsPanelProps {
    summary?: TicketAnalyticsSummary;
    officers?: OfficerTicketPerformance[];
    byPriority?: TicketPriorityBreakdown[];
    isLoading?: boolean;
    hasActiveFilter?: boolean;
}

type OfficerSortKey =
    | 'name'
    | 'assigned_total'
    | 'unanswered_assigned_count'
    | 'response_rate'
    | 'avg_first_response_minutes'
    | 'avg_resolution_minutes'
    | 'resolved_count'
    | 'avg_rating';

export function formatDurationMinutes(minutes: number | null | undefined): string {
    if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
        return '—';
    }
    if (minutes < 1) {
        return '< 1 min';
    }
    if (minutes < 60) {
        return `${Math.round(minutes)} min`;
    }
    const hours = minutes / 60;
    if (hours < 24) {
        return `${hours.toFixed(1)} hr${hours >= 2 ? 's' : ''}`;
    }
    const days = hours / 24;
    return `${days.toFixed(1)} day${days >= 2 ? 's' : ''}`;
}

export default function TicketAnalyticsPanel({
    summary,
    officers = [],
    byPriority = [],
    isLoading = false,
    hasActiveFilter = false,
}: TicketAnalyticsPanelProps) {
    const [sortBy, setSortBy] = useState<OfficerSortKey>('assigned_total');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

    const sortedOfficers = useMemo(() => {
        const list = [...officers];
        list.sort((a, b) => {
            if (sortBy === 'name') {
                return sortDir === 'asc'
                    ? a.name.localeCompare(b.name)
                    : b.name.localeCompare(a.name);
            }
            const rawA = a[sortBy];
            const rawB = b[sortBy];
            if (rawA === null && rawB === null) return 0;
            if (rawA === null) return 1;
            if (rawB === null) return -1;
            return sortDir === 'asc' ? Number(rawA) - Number(rawB) : Number(rawB) - Number(rawA);
        });
        return list;
    }, [officers, sortBy, sortDir]);

    const toggleSort = (field: OfficerSortKey) => {
        if (sortBy === field) {
            setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortBy(field);
            setSortDir(field === 'name' || field === 'avg_first_response_minutes' || field === 'avg_resolution_minutes' ? 'asc' : 'desc');
        }
    };

    if (isLoading) {
        return (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-gray-500 shadow-xs">
                <i className="fas fa-circle-notch fa-spin text-3xl text-emerald-600 mb-2" />
                <p className="text-sm">Calculating ticket SLA and officer performance metrics...</p>
            </div>
        );
    }

    if (!summary) {
        return null;
    }

    const priorityColors: Record<string, string> = {
        urgent: 'bg-rose-50 border-rose-200 text-rose-700',
        high: 'bg-amber-50 border-amber-200 text-amber-700',
        medium: 'bg-blue-50 border-blue-200 text-blue-700',
        low: 'bg-gray-50 border-gray-200 text-gray-700',
    };

    return (
        <div data-tour="ticket-analytics-panel" className="space-y-5">
            {hasActiveFilter && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
                    <i className="fas fa-filter text-emerald-600" />
                    <span>Analytics below reflect the active date range, priority, and category filters.</span>
                </div>
            )}

            {/* SLA & Quality KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Avg First Response</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600 text-sm">
                            <i className="fas fa-reply" />
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {formatDurationMinutes(summary.avg_first_response_minutes)}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                        {summary.awaiting_first_response_tickets} active awaiting 1st reply
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Avg Resolve Time</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 text-sm">
                            <i className="fas fa-stopwatch" />
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {formatDurationMinutes(summary.avg_resolution_minutes)}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                        {summary.resolved_tickets} currently resolved
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Unassigned Active</span>
                        <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm ${summary.unassigned_active_tickets > 0 ? 'bg-rose-50 text-rose-600' : 'bg-gray-100 text-gray-600'}`}>
                            <i className="fas fa-user-slash" />
                        </span>
                    </div>
                    <p className={`mt-2 text-2xl font-bold ${summary.unassigned_active_tickets > 0 ? 'text-rose-600' : 'text-gray-900'}`}>
                        {summary.unassigned_active_tickets}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                        Never auto-closed while unassigned
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Auto-Closed / Reopened</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 text-sm">
                            <i className="fas fa-clock-rotate-left" />
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {summary.auto_closed_tickets}
                        <span className="ml-1.5 text-sm font-medium text-gray-500">({summary.auto_closed_rate}%)</span>
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                        {summary.reopened_tickets} reopened ({summary.reopen_rate}%)
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Requester Rating</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-50 text-amber-500 text-sm">
                            <i className="fas fa-star" />
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-gray-900">
                        {summary.avg_rating !== null ? `${summary.avg_rating.toFixed(1)} / 5` : '—'}
                    </p>
                    <p className="mt-1 text-[11px] text-gray-500">
                        {summary.rated_count > 0
                            ? `${summary.helpful_rate ?? 0}% helpful (${summary.rated_count} rated)`
                            : 'No requester ratings yet'}
                    </p>
                </div>
            </div>

            {/* Priority SLA Breakdown */}
            {byPriority.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {byPriority.map(item => (
                        <div key={item.priority} className={`rounded-xl border p-3.5 ${priorityColors[item.priority] || 'bg-gray-50 border-gray-200 text-gray-700'}`}>
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider">{item.priority}</span>
                                <span className="text-xs font-semibold">{item.total} total · {item.active} active</span>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[11px] opacity-90">
                                <span>1st Reply: <strong>{formatDurationMinutes(item.avg_first_response_minutes)}</strong></span>
                                <span>Resolve: <strong>{formatDurationMinutes(item.avg_resolution_minutes)}</strong></span>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Officer Performance Table */}
            <div className="rounded-2xl border border-gray-200 bg-white shadow-xs overflow-hidden">
                <div className="border-b border-gray-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-bold text-gray-900">Officer Responsiveness & Resolution Performance</h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Tracks whether assigned officers reply publicly, how quickly they respond/resolve, reopen rates, and requester ratings.
                        </p>
                    </div>
                </div>

                {sortedOfficers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-gray-500">
                        No support officers or ticket activity found for the selected filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[920px] text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50/75 text-gray-600 font-semibold uppercase tracking-wider">
                                    <th className="py-3 px-4">
                                        <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Officer {sortBy === 'name' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('assigned_total')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Assigned {sortBy === 'assigned_total' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('unanswered_assigned_count')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Unanswered {sortBy === 'unanswered_assigned_count' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('response_rate')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Response Rate {sortBy === 'response_rate' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('avg_first_response_minutes')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Avg 1st Reply {sortBy === 'avg_first_response_minutes' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('avg_resolution_minutes')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Avg Resolve {sortBy === 'avg_resolution_minutes' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-3 text-right">
                                        <button type="button" onClick={() => toggleSort('resolved_count')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Resolved / Closed {sortBy === 'resolved_count' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                    <th className="py-3 px-4 text-right">
                                        <button type="button" onClick={() => toggleSort('avg_rating')} className="inline-flex items-center gap-1 hover:text-gray-900">
                                            Satisfaction {sortBy === 'avg_rating' && <i className={`fas fa-sort-${sortDir === 'asc' ? 'up' : 'down'}`} />}
                                        </button>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {sortedOfficers.map(officer => (
                                    <tr key={officer.officer_id} className="hover:bg-gray-50/70">
                                        <td className="py-3 px-4">
                                            <div className="font-semibold text-gray-900">{officer.name}</div>
                                            <div className="text-[11px] text-gray-500 capitalize">
                                                {officer.role} · {officer.public_replies_sent} public repl{officer.public_replies_sent === 1 ? 'y' : 'ies'}
                                            </div>
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap">
                                            <span className="font-semibold text-gray-900">{officer.assigned_total}</span>
                                            {officer.active_assigned > 0 && (
                                                <span className="ml-1.5 text-[11px] text-amber-700">({officer.active_assigned} active)</span>
                                            )}
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap">
                                            {officer.unanswered_assigned_count > 0 ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                                    <i className="fas fa-exclamation-triangle text-[10px]" />
                                                    {officer.unanswered_assigned_count}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">0</span>
                                            )}
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap">
                                            {officer.response_rate !== null ? (
                                                <span className={`font-semibold ${officer.response_rate >= 90 ? 'text-emerald-700' : officer.response_rate >= 70 ? 'text-amber-700' : 'text-rose-700'}`}>
                                                    {officer.response_rate}%
                                                </span>
                                            ) : (
                                                <span className="text-gray-400">—</span>
                                            )}
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap font-medium text-gray-800">
                                            {formatDurationMinutes(officer.avg_first_response_minutes)}
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap font-medium text-gray-800">
                                            {formatDurationMinutes(officer.avg_resolution_minutes)}
                                        </td>

                                        <td className="py-3 px-3 text-right whitespace-nowrap">
                                            <div className="font-semibold text-gray-900">
                                                {officer.resolved_count} resolved
                                                {officer.resolution_rate !== null && (
                                                    <span className="ml-1 text-[11px] font-normal text-gray-500">({officer.resolution_rate}%)</span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-gray-500">
                                                {officer.manual_closed_count} manual · {officer.auto_closed_count} auto
                                                {officer.reopened_count > 0 && (
                                                    <span className="ml-1 text-amber-700 font-medium">· {officer.reopened_count} reopened</span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="py-3 px-4 text-right whitespace-nowrap">
                                            {officer.avg_rating !== null ? (
                                                <div>
                                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                                                        <i className="fas fa-star text-[10px]" />
                                                        {officer.avg_rating.toFixed(1)}
                                                    </span>
                                                    <div className="text-[11px] text-gray-500">
                                                        {officer.helpful_rate ?? 0}% helpful ({officer.rated_count})
                                                    </div>
                                                </div>
                                            ) : (
                                                <span className="text-gray-400">No ratings</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
