import SortableHeader from '../../components/ui/SortableHeader';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    getTickets,
    getTicketAnalytics,
    getTicketAutoCloseSettings,
    type TicketSummary,
    type TicketQueryParams,
} from '../../api/tickets';
import NewTicketModal from '../../components/tickets/NewTicketModal';
import TicketDetailModal from '../../components/tickets/TicketDetailModal';
import TicketAnalyticsPanel, { formatDurationMinutes } from '../../components/tickets/TicketAnalyticsPanel';
import TicketAutoCloseModal from '../../components/tickets/TicketAutoCloseModal';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';
import DateRangeFilter from '../../components/ui/DateRangeFilter';
import PageHeader from '../../components/ui/PageHeader';
import { useAuth } from '../../contexts/AuthContext';

const CATEGORIES = [
    { value: '', label: 'All Categories' },
    { value: 'membership', label: 'Membership' },
    { value: 'savings_deposits', label: 'Savings & Deposits' },
    { value: 'withdrawals', label: 'Withdrawals & OTP' },
    { value: 'loans', label: 'Loans & Borrowing' },
    { value: 'repayments', label: 'Loan Repayments' },
    { value: 'account_security', label: 'Account Security' },
    { value: 'technical_issue', label: 'Technical Issue' },
    { value: 'other', label: 'General / Other' },
];

export default function TicketsPage() {
    const { user } = useAuth();
    const canViewAnalytics = !!user?.permissions?.includes('tickets.analytics');
    const canConfigureAutoClose = !!user?.permissions?.includes('settings.update');

    const [scope, setScope] = useState<'all' | 'mine'>('all');
    const [activeTab, setActiveTab] = useState<'queue' | 'analytics'>('queue');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [priorityFilter, setPriorityFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [sort, setSort] = useState('last_reply_at');
    const [direction, setDirection] = useState<'asc' | 'desc'>('desc');
    const [page, setPage] = useState(1);

    const [isNewTicketOpen, setIsNewTicketOpen] = useState(false);
    const [isAutoCloseOpen, setIsAutoCloseOpen] = useState(false);
    const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);

    const queryParams: TicketQueryParams = {
        scope,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        category: categoryFilter || undefined,
        from: from || undefined,
        to: to || undefined,
        sort,
        direction,
        page,
        per_page: 10,
    };

    const { data: ticketData, isLoading, refetch } = useQuery({
        queryKey: ['tickets', queryParams],
        queryFn: () => getTickets(queryParams),
    });

    const analyticsFilters = {
        from: from || undefined,
        to: to || undefined,
        priority: priorityFilter || undefined,
        category: categoryFilter || undefined,
    };

    const {
        data: analyticsData,
        isLoading: isLoadingAnalytics,
        refetch: refetchAnalytics,
    } = useQuery({
        queryKey: ['ticket-analytics', analyticsFilters],
        queryFn: () => getTicketAnalytics(analyticsFilters),
        enabled: canViewAnalytics,
    });

    const { data: autoCloseData } = useQuery({
        queryKey: ['ticket-auto-close-settings'],
        queryFn: getTicketAutoCloseSettings,
        enabled: canConfigureAutoClose || canViewAnalytics,
    });

    const counts = ticketData?.counts;
    const analyticsSummary = analyticsData?.data?.summary;
    const autoCloseSettings = autoCloseData?.data;

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'open':
                return <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800"><span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />Open</span>;
            case 'in_progress':
                return <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800"><span className="w-1.5 h-1.5 rounded-full bg-amber-600" />In Progress</span>;
            case 'resolved':
                return <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800"><i className="fas fa-check text-[10px]" />Resolved</span>;
            case 'closed':
                return <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">Closed</span>;
            default:
                return <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700">{status}</span>;
        }
    };

    const getPriorityBadge = (priority: string) => {
        switch (priority) {
            case 'urgent':
                return <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-rose-100 text-rose-700">Urgent</span>;
            case 'high':
                return <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-amber-100 text-amber-700">High</span>;
            case 'medium':
                return <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-blue-100 text-blue-700">Medium</span>;
            case 'low':
                return <span className="px-2 py-0.5 rounded text-[11px] font-medium uppercase bg-gray-100 text-gray-600">Low</span>;
            default:
                return null;
        }
    };

    const handleColumnSort = (field: string) => {
        setDirection(sort === field && direction === 'asc' ? 'desc' : 'asc');
        setSort(field);
        setPage(1);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Support Desk & Tickets"
                description="Manage member inquiries, resolve technical issues, and provide cooperative support."
                icon="fas fa-headset"
                action={
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canConfigureAutoClose && (
                            <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                data-tour="tickets-auto-close"
                                onClick={() => setIsAutoCloseOpen(true)}
                            >
                                <i className="fas fa-clock mr-1.5"></i>
                                {autoCloseSettings
                                    ? autoCloseSettings.enabled
                                        ? `Auto-Close: ${autoCloseSettings.hours}h`
                                        : 'Auto-Close: Off'
                                    : 'Auto-Close Rules'}
                            </Button>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            size="md"
                            onClick={() => setIsNewTicketOpen(true)}
                            className="shrink-0"
                        >
                            <i className="fas fa-plus mr-1.5"></i>
                            New Ticket
                        </Button>
                    </div>
                }
            />

            {/* Metric KPI Cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Total Tickets</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-100 text-gray-600 text-sm">
                            <i className="fas fa-ticket-alt"></i>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-gray-900">{counts?.total ?? 0}</p>
                </div>

                <div className="rounded-2xl border border-blue-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">Open Inquiries</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600 text-sm">
                            <i className="fas fa-inbox"></i>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-blue-600">{counts?.open ?? 0}</p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-amber-600">In Progress</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 text-sm">
                            <i className="fas fa-spinner"></i>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-amber-600">{counts?.in_progress ?? 0}</p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Resolved / Closed</span>
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 text-sm">
                            <i className="fas fa-check-circle"></i>
                        </span>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-emerald-600">
                        {(counts?.resolved ?? 0) + (counts?.closed ?? 0)}
                    </p>
                </div>
            </div>

            {canViewAnalytics && analyticsSummary && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-cyan-200 bg-cyan-50/40 px-4 py-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700">Avg 1st Response</span>
                        <p className="mt-0.5 text-lg font-bold text-cyan-950">{formatDurationMinutes(analyticsSummary.avg_first_response_minutes)}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 px-4 py-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">Avg Resolve Time</span>
                        <p className="mt-0.5 text-lg font-bold text-emerald-950">{formatDurationMinutes(analyticsSummary.avg_resolution_minutes)}</p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/40 px-4 py-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Awaiting 1st Reply</span>
                        <p className="mt-0.5 text-lg font-bold text-amber-950">{analyticsSummary.awaiting_first_response_tickets}</p>
                    </div>
                    <div className="rounded-xl border border-yellow-200 bg-yellow-50/40 px-4 py-3">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Requester Rating</span>
                        <p className="mt-0.5 text-lg font-bold text-gray-900">
                            {analyticsSummary.avg_rating !== null ? `${analyticsSummary.avg_rating.toFixed(1)} / 5` : '—'}
                            {analyticsSummary.helpful_rate !== null && (
                                <span className="ml-1.5 text-xs font-medium text-gray-600">({analyticsSummary.helpful_rate}% helpful)</span>
                            )}
                        </p>
                    </div>
                </div>
            )}

            {/* Scope Switcher & Filters */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs space-y-4">
                {/* Tabs */}
                <div className="flex items-center justify-between border-b border-gray-200 pb-3 flex-wrap gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => { setScope('all'); setActiveTab('queue'); setPage(1); }}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                                activeTab === 'queue' && scope === 'all'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            <i className="fas fa-headset text-xs"></i>
                            <span>Support Queue (All Tickets)</span>
                            {counts?.active_total !== undefined && counts.active_total > 0 && (
                                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                    activeTab === 'queue' && scope === 'all' ? 'bg-white text-emerald-700' : 'bg-emerald-100 text-emerald-800'
                                }`}>
                                    {counts.active_total}
                                </span>
                            )}
                        </button>

                        {canViewAnalytics && (
                            <button
                                type="button"
                                data-tour="tickets-analytics-tab"
                                onClick={() => setActiveTab('analytics')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                                    activeTab === 'analytics'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                <i className="fas fa-chart-line text-xs"></i>
                                <span>Analytics & Officer Performance</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => { setScope('mine'); setActiveTab('queue'); setPage(1); }}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                                activeTab === 'queue' && scope === 'mine'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            <i className="fas fa-user text-xs"></i>
                            <span>My Tickets</span>
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            refetch();
                            if (canViewAnalytics) refetchAnalytics();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        title="Refresh ticket queue"
                    >
                        <i className="fas fa-rotate text-xs"></i>
                        <span>Refresh</span>
                    </button>
                </div>

                {/* Filter Controls */}
                <div data-tour="tickets-filters" className="table-toolbar grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    {/* Search */}
                    <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                            <i className="fas fa-search text-xs"></i>
                        </span>
                        <input
                            type="text"
                            value={search}
                            onChange={e => { setSearch(e.target.value); setPage(1); }}
                            placeholder="Search by ticket #, subject, user..."
                            className="w-full rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-3 text-xs text-gray-800 placeholder:text-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    {/* Status filter */}
                    <div>
                        <select
                            value={statusFilter}
                            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        >
                            <option value="">All Statuses</option>
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                        </select>
                    </div>

                    {/* Priority filter */}
                    <div>
                        <select
                            value={priorityFilter}
                            onChange={e => { setPriorityFilter(e.target.value); setPage(1); }}
                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        >
                            <option value="">All Priorities</option>
                            <option value="urgent">Urgent</option>
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                        </select>
                    </div>

                    {/* Category filter */}
                    <div>
                        <select
                            value={categoryFilter}
                            onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}
                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        >
                            {CATEGORIES.map(c => (
                                <option key={c.value} value={c.value}>{c.label}</option>
                            ))}
                        </select>
                    </div>
                    <DateRangeFilter from={from} to={to} onFromChange={value => { setFrom(value); setPage(1); }} onToChange={value => { setTo(value); setPage(1); }} />
                    <select value={`${sort}:${direction}`} onChange={e => { const [field, order] = e.target.value.split(':'); setSort(field); setDirection(order as 'asc' | 'desc'); setPage(1); }} aria-label="Sort tickets" className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800">
                        <option value="last_reply_at:desc">Recently active</option><option value="last_reply_at:asc">Least recently active</option><option value="created_at:desc">Newest tickets</option><option value="created_at:asc">Oldest tickets</option><option value="priority:desc">Priority Z–A</option><option value="status:asc">Status A–Z</option>
                    </select>
                </div>
            </div>

            {/* Tickets Table / Analytics View */}
            {activeTab === 'analytics' && canViewAnalytics ? (
                <TicketAnalyticsPanel
                    summary={analyticsData?.data?.summary}
                    officers={analyticsData?.data?.officers}
                    byPriority={analyticsData?.data?.by_priority}
                    isLoading={isLoadingAnalytics}
                    hasActiveFilter={Boolean(from || to || priorityFilter || categoryFilter)}
                />
            ) : (
            <div className="rounded-2xl border border-gray-200 bg-white shadow-xs overflow-hidden">
                {isLoading ? (
                    <div className="py-20 text-center text-gray-500">
                        <i className="fas fa-circle-notch fa-spin text-3xl text-emerald-600 mb-2" />
                        <p className="text-sm">Loading ticket queue...</p>
                    </div>
                ) : (ticketData?.data?.length ?? 0) === 0 ? (
                    <div className="py-16 text-center text-gray-500">
                        <i className="fas fa-ticket-alt text-4xl text-gray-300 mb-3" />
                        <h3 className="font-semibold text-gray-800 text-base">No tickets found</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                            {search || statusFilter || priorityFilter || categoryFilter
                                ? 'No tickets match the selected filters.'
                                : scope === 'all'
                                ? 'The support queue is clear. No tickets have been submitted.'
                                : 'You have not submitted any internal tickets.'}
                        </p>
                    </div>
                ) : (
                    <div data-tour="tickets-list" className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50/75 text-gray-600 font-semibold uppercase tracking-wider">
                                    <SortableHeader field="ticket_number" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Ticket</SortableHeader>
                                    <SortableHeader field="requester" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Requester</SortableHeader>
                                    <SortableHeader field="subject" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Topic / Subject</SortableHeader>
                                    <SortableHeader field="priority" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Priority</SortableHeader>
                                    <SortableHeader field="status" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Status</SortableHeader>
                                    <SortableHeader field="assignee" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4">Assignee</SortableHeader>
                                    <SortableHeader field="last_reply_at" sort={sort} direction={direction} onSort={handleColumnSort} className="py-3 px-4 text-right">Last Activity</SortableHeader>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {ticketData?.data.map((ticket: TicketSummary) => (
                                    <tr
                                        key={ticket.id}
                                        onClick={() => setSelectedTicketId(ticket.id)}
                                        className="hover:bg-emerald-50/40 cursor-pointer transition-colors group"
                                    >
                                        <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 whitespace-nowrap">
                                            {ticket.ticket_number}
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <div className="font-semibold text-gray-900 group-hover:text-emerald-700 transition-colors truncate max-w-[140px]">
                                                {ticket.requester_name}
                                            </div>
                                            <div className="text-[11px] text-gray-500 capitalize">
                                                {ticket.requester_role}
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 max-w-xs">
                                            <div className="flex items-center gap-1.5 mb-0.5">
                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-100 text-gray-600 uppercase font-semibold">
                                                    {ticket.category.replace(/_/g, ' ')}
                                                </span>
                                            </div>
                                            <div className="font-medium text-gray-800 truncate" title={ticket.subject}>
                                                {ticket.subject}
                                            </div>
                                            {ticket.latest_message_snippet && (
                                                <div className="text-[11px] text-gray-400 truncate">
                                                    {ticket.latest_message_snippet}
                                                </div>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                            {getPriorityBadge(ticket.priority)}
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap">
                                            <div className="flex flex-col items-start gap-1">
                                                {getStatusBadge(ticket.status)}
                                                {ticket.auto_closed && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium">
                                                        Auto-closed
                                                    </span>
                                                )}
                                                {ticket.requester_rating !== null && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 font-semibold">
                                                        <i className="fas fa-star text-[9px]" />
                                                        {ticket.requester_rating}/5
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                                            {ticket.assignee_name ? (
                                                <span className="inline-flex items-center gap-1 font-medium text-gray-800">
                                                    <i className="fas fa-user-check text-emerald-600 text-[10px]" />
                                                    {ticket.assignee_name}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 italic">Unassigned</span>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4 text-right text-gray-500 whitespace-nowrap">
                                            <div>{ticket.created_at_human}</div>
                                            <span className="text-[10px] font-medium text-emerald-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                                Open thread &rarr;
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Pagination */}
                {ticketData?.pagination && ticketData.pagination.last_page > 1 && (
                    <div className="p-4 border-t border-gray-200">
                        <Pagination
                            page={ticketData.pagination.current_page}
                            lastPage={ticketData.pagination.last_page}
                            onChange={setPage}
                            total={ticketData.pagination.total}
                            perPage={ticketData.pagination.per_page}
                        />
                    </div>
                )}
            </div>
            )}

            {/* Modals */}
            <NewTicketModal
                open={isNewTicketOpen}
                onClose={() => setIsNewTicketOpen(false)}
                onSuccess={(ticket) => {
                    refetch();
                    if (canViewAnalytics) refetchAnalytics();
                    setSelectedTicketId(ticket.id);
                }}
            />

            <TicketDetailModal
                ticketId={selectedTicketId}
                open={!!selectedTicketId}
                onClose={() => setSelectedTicketId(null)}
                onTicketUpdated={() => {
                    refetch();
                    if (canViewAnalytics) refetchAnalytics();
                }}
            />

            {canConfigureAutoClose && (
                <TicketAutoCloseModal
                    open={isAutoCloseOpen}
                    onClose={() => setIsAutoCloseOpen(false)}
                    currentSettings={autoCloseSettings}
                />
            )}
        </div>
    );
}
